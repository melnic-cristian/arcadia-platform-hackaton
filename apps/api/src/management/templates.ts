import { BadRequestException, NotFoundException } from '@nestjs/common';
import { db, Q, tx } from '../core/db';
import { parse } from '../core/validate';
import { management } from '../contracts';
import { audienceCount } from './audience';
import { fmt } from './filters';
import { EventRow, loadEvents } from './metrics';

export interface TemplateRow {
  id: string; name: string; type: 'push' | 'offer'; enabled: boolean;
  triggers: { rule: string; params: Record<string, any> }[];
  audience: management.AudienceRules; offer: management.OfferSpec | null; message: { title: string; body: string };
  guardrails: { max_one_offer_per_days: number; no_offers_last_days: number; manager_review: true };
  is_seed: boolean; created_at: Date; updated_at: Date | null;
}

export async function loadTemplates(opts: { enabledOnly?: boolean } = {}, q: Q = db): Promise<TemplateRow[]> {
  return q.query<TemplateRow>(
    `select id, name, type, enabled, triggers, audience, offer, message, guardrails, is_seed, created_at, updated_at
     from action_templates where deleted_at is null ${opts.enabledOnly ? 'and enabled' : ''} order by created_at, name`,
  );
}
export async function loadTemplate(id: string, q: Q = db): Promise<TemplateRow> {
  const t = await q.one<TemplateRow>(
    `select id, name, type, enabled, triggers, audience, offer, message, guardrails, is_seed, created_at, updated_at
     from action_templates where id = $1 and deleted_at is null`,
    [id],
  );
  if (!t) throw new NotFoundException('Template not found');
  return t;
}

export const VARIABLES = ['artist', 'city', 'date', 'venue', 'price', 'tier', 'release', 'next_show'];

export type Vars = { artist?: string; city?: string; date?: string; venue?: string; price?: string; tier?: string; release?: string; next_show?: string };

/** Fills {variables}; unknown or missing ones are left out cleanly. {tier} stays when keepTier is set (filled per fan at send). */
export function fill(text: string, vars: Vars, keepTier = false): string {
  return text
    .replace(/\{(\w+)\}/g, (m, k: string) => {
      if (k === 'tier' && keepTier) return m;
      const v = (vars as Record<string, string | undefined>)[k];
      return v ?? '';
    })
    .replace(/\s+([.,:;])/g, '$1')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Variable values for an artist and (optionally) one of their events. */
export async function varsFor(artistId: string | null, event: EventRow | null, offer: management.OfferSpec | null, q: Q = db): Promise<Vars> {
  if (!artistId) return {};
  const artist = await q.one<{ name: string }>('select name from artists where id = $1', [artistId]);
  const release = await q.one<{ title: string }>('select title from releases where artist_id = $1 order by released_on desc limit 1', [artistId]);
  const next = event ?? (await loadEvents({ artistIds: [artistId], upcomingOnly: true }, q))[0] ?? null;
  const type = event && offer?.ticket_type ? event.ticketTypes.find((t) => t.key === offer.ticket_type) : null;
  const price = event ? (type?.price_lei ?? Math.min(...event.ticketTypes.map((t) => t.price_lei))) : null;
  return {
    artist: artist?.name,
    city: event?.city,
    date: event ? fmt.dayLong(event.startsAt) : undefined,
    venue: event?.venue,
    price: price != null && Number.isFinite(price) ? `${fmt.n(price)} lei` : undefined,
    release: release?.title,
    next_show: next ? `${next.venue}, ${next.city}, ${fmt.dayLong(next.startsAt)}` : 'dates soon',
  };
}

function shape(t: TemplateRow, stats?: { sent: number; last_sent: Date | null }): management.Template {
  return {
    id: t.id, name: t.name, type: t.type, enabled: t.enabled, triggers: t.triggers as any, audience: t.audience, offer: t.offer, message: t.message,
    guardrails: { ...t.guardrails, manager_review: true }, isSeed: t.is_seed, createdAt: t.created_at.toISOString(), updatedAt: t.updated_at?.toISOString() ?? null,
    sent: stats?.sent ?? 0, lastSent: stats?.last_sent?.toISOString() ?? null,
  };
}

export async function templateView(id: string): Promise<management.Template> {
  const t = await loadTemplate(id);
  const s = await db.one<{ sent: number; last_sent: Date | null }>(
    `select count(*)::int as sent, max(sent_at) as last_sent from campaigns where template_id = $1 and status = 'sent' and not is_test`, [id]);
  return shape(t, s ?? undefined);
}

export async function listTemplates(): Promise<management.TemplatesList> {
  const templates = await loadTemplates();
  const stats = await db.query<{ template_id: string; sent: number; last_sent: Date | null }>(
    `select template_id, count(*)::int as sent, max(sent_at) as last_sent from campaigns where status = 'sent' and not is_test and template_id is not null group by 1`,
  );
  const by = new Map(stats.map((s) => [s.template_id, s]));
  // The preview sample is the Mira Vale · Iași show when it exists, else the next show on sale.
  const events = await loadEvents({ upcomingOnly: true });
  const sampleEvent = events.find((e) => e.city === 'Iași') ?? events[0] ?? null;
  const v = sampleEvent ? await varsFor(sampleEvent.artistId, sampleEvent, null) : {};
  return {
    templates: templates.map((t) => shape(t, by.get(t.id))),
    sample: { artist: v.artist ?? 'Artist', city: v.city ?? 'City', date: v.date ?? 'Date', venue: v.venue ?? 'Venue', price: v.price ?? '0 lei', tier: 'Gold', release: v.release ?? 'New single', next_show: v.next_show ?? 'dates soon' },
    variables: VARIABLES,
  };
}

function checkBody(b: { type?: string; offer?: unknown }) {
  if (b.type === 'offer' && !b.offer) throw new BadRequestException('An offer template needs an offer');
}

export async function createTemplate(raw: unknown): Promise<management.Template> {
  const b = parse(management.TemplateBody, raw);
  checkBody(b);
  const row = await db.one<{ id: string }>(
    `insert into action_templates (name, type, enabled, triggers, audience, offer, message, guardrails, updated_at)
     values ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, now()) returning id`,
    [b.name, b.type, b.enabled, JSON.stringify(b.triggers), JSON.stringify({ ...b.audience, push_opt_in: true }), b.type === 'offer' ? JSON.stringify(b.offer) : null,
     JSON.stringify(b.message), JSON.stringify({ ...b.guardrails, manager_review: true })],
  );
  return templateView(row!.id);
}

export async function patchTemplate(id: string, raw: unknown): Promise<management.Template> {
  const b = parse(management.TemplatePatch, raw);
  await tx(async (q) => {
    const t = await loadTemplate(id, q);
    const next = {
      name: b.name ?? t.name, type: b.type ?? t.type, enabled: b.enabled ?? t.enabled, triggers: b.triggers ?? t.triggers,
      audience: { ...(b.audience ?? t.audience), push_opt_in: true }, offer: b.offer !== undefined ? b.offer : t.offer, message: b.message ?? t.message,
      // manager review and push opt-in can never be switched off
      guardrails: { ...t.guardrails, ...(b.guardrails ?? {}), manager_review: true },
    };
    checkBody(next);
    await q.exec(
      `update action_templates set name = $2, type = $3, enabled = $4, triggers = $5::jsonb, audience = $6::jsonb, offer = $7::jsonb, message = $8::jsonb,
              guardrails = $9::jsonb, updated_at = now() where id = $1`,
      [id, next.name, next.type, next.enabled, JSON.stringify(next.triggers), JSON.stringify(next.audience), next.type === 'offer' && next.offer ? JSON.stringify(next.offer) : null,
       JSON.stringify(next.message), JSON.stringify(next.guardrails)],
    );
  });
  return templateView(id);
}

export async function deleteTemplate(id: string): Promise<{ ok: true }> {
  await loadTemplate(id);
  await db.exec(`update action_templates set deleted_at = now(), updated_at = now() where id = $1`, [id]);
  return { ok: true };
}

/** Audience estimate for a template's rules: every push-on fan in the tiers, and per roster artist. */
export async function templateAudience(rules: management.AudienceRules): Promise<{ total: number; tiers: { tier: 'Gold' | 'Silver' | 'Fan'; count: number }[]; perArtist: { artistId: string; artist: string; count: number }[] }> {
  const all = await audienceCount({ ...rules, follows_artist: false, bought_before: false, exclude_event_ticket_holders: false }, { artistId: null, eventId: null });
  const artists = await db.query<{ id: string; name: string }>(`select id, name from artists where status = 'roster' order by name`);
  const perArtist = await Promise.all(
    artists.map(async (a) => ({ artistId: a.id, artist: a.name, count: (await audienceCount({ ...rules, exclude_event_ticket_holders: false }, { artistId: a.id, eventId: null })).count })),
  );
  return { total: all.count, tiers: all.byTier, perArtist };
}
