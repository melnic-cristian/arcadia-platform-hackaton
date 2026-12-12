import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../core/auth';
import { config } from '../core/config';
import { db, Q, tx } from '../core/db';
import { parse } from '../core/validate';
import { management } from '../contracts';
import { emit } from '../platform/events.service';
import { discoCopy } from './ai';
import { computeAlerts } from './alerts';
import { audienceCount, audienceQuery } from './audience';
import { benchmarkFor, Forecast, forecastFor } from './disco';
import { fmt, pct } from './filters';
import { EventRow, loadEvent, seatsLeft, toMetrics } from './metrics';
import { fill, loadTemplate, loadTemplates, TemplateRow, varsFor } from './templates';

type TierName = 'Gold' | 'Silver' | 'Fan';
const TIERS: TierName[] = ['Gold', 'Silver', 'Fan'];
const SIM_HOURS = 72;

interface CampaignRow {
  id: string; template_id: string | null; event_id: string | null; artist_id: string | null; type: 'push' | 'offer'; status: 'draft' | 'sent';
  name: string; audience_rules: management.AudienceRules; audience_count: number | null; offer: management.OfferSpec | null; title: string; body: string;
  channels: string[]; drafted_by_ai: boolean; alert_key: string | null; is_test: boolean; is_seed: boolean;
  forecast: Forecast | null; was: { soldPct: number; pace: number | null; sold: number; byTier: { tier: TierName; count: number }[] } | null;
  created_at: Date; sent_at: Date | null; sim_started_at: Date | null; benchmark: unknown; skip_offer_guard: boolean;
}

async function loadCampaign(id: string, q: Q = db, lock = false): Promise<CampaignRow> {
  const c = await q.one<CampaignRow>(`select * from campaigns where id = $1 ${lock ? 'for update' : ''}`, [id]);
  if (!c) throw new NotFoundException('Campaign not found');
  return c;
}

function scopeOf(c: Pick<CampaignRow, 'artist_id' | 'event_id' | 'type' | 'skip_offer_guard'>, t: TemplateRow | null) {
  return { artistId: c.artist_id, eventId: c.event_id, offerGuardDays: c.type === 'offer' && !c.skip_offer_guard ? t?.guardrails.max_one_offer_per_days ?? 14 : null };
}

async function templateOf(c: CampaignRow, q: Q = db): Promise<TemplateRow | null> {
  if (!c.template_id) return null;
  return q.one<TemplateRow>(`select id, name, type, enabled, triggers, audience, offer, message, guardrails, is_seed, created_at, updated_at from action_templates where id = $1`, [c.template_id]);
}

export async function campaignView(id: string): Promise<management.Campaign> {
  const c = await loadCampaign(id);
  const [t, event, artist] = await Promise.all([
    templateOf(c),
    c.event_id ? loadEvent(c.event_id) : null,
    c.artist_id ? db.one<{ id: string; name: string }>('select id, name from artists where id = $1', [c.artist_id]) : null,
  ]);
  let audienceCountN = c.audience_count ?? 0;
  let byTier = c.was?.byTier ?? TIERS.map((tier) => ({ tier, count: 0 }));
  let forecast = c.forecast;
  let validUntil: string | null = null;
  if (c.status === 'draft') {
    const aud = await audienceCount(c.audience_rules, scopeOf(c, t));
    audienceCountN = aud.count;
    byTier = aud.byTier;
    if (t) forecast = forecastFor({ type: c.type, offer: c.offer }, await benchmarkFor(t), aud, c.type === 'offer' && event ? await seatsLeft(event) : null);
    if (c.offer) validUntil = new Date(Date.now() + c.offer.window_hours * 3_600_000).toISOString();
  } else if (c.type === 'offer') {
    const o = await db.one<{ window_end: Date }>('select window_end from offers where campaign_id = $1', [id]);
    validUntil = o?.window_end.toISOString() ?? null;
  }
  return {
    id: c.id, name: c.name, type: c.type, status: c.status, title: c.title, body: c.body, draftedByAi: c.drafted_by_ai,
    audienceRules: { ...c.audience_rules, push_opt_in: true }, audienceCount: audienceCountN, audienceByTier: byTier, offer: c.offer,
    channels: { notification: true, eventBanner: c.channels.includes('event_banner') }, validUntil, forecast,
    sentAt: c.sent_at?.toISOString() ?? null, createdAt: c.created_at.toISOString(),
    template: t ? { id: t.id, name: t.name, guardrails: { ...t.guardrails, manager_review: true } } : null,
    event: event ? toMetrics(event) : null, artist, deliveryNote: 'Now · to the Fan app inbox',
  };
}

export async function listCampaigns(): Promise<management.CampaignListItem[]> {
  const rows = await db.query(
    `select c.id, c.name, c.type, c.status, t.name as template, a.name as artist, c.audience_count, c.sent_at, c.created_at, c.drafted_by_ai, c.is_seed,
            coalesce(e.delivered, 0)::int as delivered, coalesce(e.opened, 0)::int as opened,
            greatest(coalesce(e.converted, 0), coalesce(o.buyers, 0))::int as converted
     from campaigns c
     left join action_templates t on t.id = c.template_id
     left join artists a on a.id = c.artist_id
     left join (select campaign_id, count(*) filter (where type = 'delivered') as delivered, count(*) filter (where type = 'opened') as opened,
                       count(*) filter (where type = 'converted') as converted
                from campaign_events where visible_at is null or visible_at <= now() group by 1) e on e.campaign_id = c.id
     left join (select campaign_id, count(*) as buyers from sales_orders where campaign_id is not null group by 1) o on o.campaign_id = c.id and not c.is_seed
     where not c.is_test
     order by (c.status = 'draft') desc, coalesce(c.sent_at, c.created_at) desc`,
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, type: r.type, status: r.status, template: r.template, artist: r.artist, audienceCount: r.audience_count ?? 0,
    sentAt: r.sent_at?.toISOString() ?? null, createdAt: r.created_at.toISOString(), draftedByAi: r.drafted_by_ai, past: r.is_seed,
    delivered: r.delivered, opened: r.opened, converted: r.converted,
  }));
}

function fallbackCopy(t: TemplateRow, vars: Record<string, string | undefined>, variant = 0): { title: string; body: string } {
  if (variant === 0) return { title: fill(t.message.title, vars, true), body: fill(t.message.body, vars, true) };
  // A second wording so "Rewrite" changes something even with no model.
  if (t.type === 'offer' && vars.city) {
    return {
      title: fill(`${t.offer?.title ?? 'An offer'}: {artist} in {city}`, vars, true),
      body: fill(`{artist} plays {venue}, {city} on {date}. ${t.offer?.detail ?? ''} Tickets from {price}.`, vars, true),
    };
  }
  return { title: fill(`News from {artist}`, vars, true), body: fill(t.message.body, vars, true) };
}

export async function draftCampaign(raw: unknown, user: AuthUser, extra: { tiers?: TierName[]; name?: string; followUp?: boolean } = {}): Promise<management.Campaign> {
  const b = parse(management.CampaignDraftBody, raw);
  const t = await loadTemplate(b.templateId);
  const alert = b.alertKey ? (await computeAlerts()).find((a) => a.key === b.alertKey) ?? null : null;
  const eventId = b.eventId ?? alert?.eventId ?? null;
  const event = eventId ? await loadEvent(eventId) : null;
  if (eventId && !event) throw new NotFoundException('Event not found');
  const artistId = b.artistId ?? alert?.artistId ?? event?.artistId ?? null;
  if (!artistId) throw new BadRequestException('Choose an artist or a show for this campaign');
  if (t.type === 'offer' && !event) throw new BadRequestException('Choose a show for this offer');
  if (t.type === 'offer' && event && event.daysOut < t.guardrails.no_offers_last_days) {
    throw new BadRequestException(`This template sends no offers in the last ${t.guardrails.no_offers_last_days} days before a show`);
  }
  const forEvent = t.type === 'offer' || alert?.rule === 'pace_below' ? event : null;
  const offer = t.offer && forEvent && t.offer.ticket_type && !forEvent.ticketTypes.some((x) => x.key === t.offer!.ticket_type) ? { ...t.offer, ticket_type: null } : t.offer;
  const vars = await varsFor(artistId, forEvent, offer);
  let copy = fallbackCopy(t, vars);
  const ai = alert
    ? await discoCopy({ alert: { rule: alert.rule, title: alert.title, detail: alert.detail, metrics: alert.metrics }, template: { name: t.name, type: t.type, message: t.message, offer }, variables: vars, draft: copy })
    : null;
  if (ai) copy = ai;
  const rules = { ...t.audience, ...(extra.tiers ? { tiers: extra.tiers } : {}), push_opt_in: true as const };
  const name = extra.name ?? `${t.name} · ${vars.artist ?? 'Artist'}${forEvent ? ` · ${forEvent.city}` : ''}`;
  const row = await db.one<{ id: string }>(
    `insert into campaigns (template_id, event_id, artist_id, type, status, name, audience_rules, offer, title, body, channels, drafted_by_ai, copy_ai, alert_key, created_by, skip_offer_guard)
     values ($1, $2, $3, $4, 'draft', $5, $6::jsonb, $7::jsonb, $8, $9, $10::jsonb, $11, $12, $13, $14, $15) returning id`,
    [t.id, forEvent?.id ?? null, artistId, t.type, name, JSON.stringify(rules), offer ? JSON.stringify(offer) : null, copy.title, copy.body,
     JSON.stringify(forEvent ? ['inbox', 'event_banner'] : ['inbox']), Boolean(alert), Boolean(ai), b.alertKey ?? null, user.id, Boolean(extra.followUp)],
  );
  return campaignView(row!.id);
}

export async function patchCampaign(id: string, raw: unknown): Promise<management.Campaign> {
  const b = parse(management.CampaignPatch, raw);
  await tx(async (q) => {
    const c = await loadCampaign(id, q, true);
    if (c.status !== 'draft') throw new ConflictException('A sent campaign cannot be changed');
    if (b.offer !== undefined && c.type === 'offer' && !b.offer) throw new BadRequestException('An offer campaign needs an offer');
    const channels = b.channels ? ['inbox', ...(b.channels.eventBanner && c.event_id ? ['event_banner'] : [])] : c.channels;
    await q.exec(
      `update campaigns set audience_rules = $2::jsonb, offer = $3::jsonb, title = $4, body = $5, channels = $6::jsonb, name = $7 where id = $1`,
      [id, JSON.stringify({ ...(b.audienceRules ?? c.audience_rules), push_opt_in: true }), c.type === 'offer' ? JSON.stringify(b.offer ?? c.offer) : null,
       b.title ?? c.title, b.body ?? c.body, JSON.stringify(channels), b.name ?? c.name],
    );
  });
  return campaignView(id);
}

export async function deleteCampaign(id: string): Promise<{ ok: true }> {
  const c = await loadCampaign(id);
  if (c.status !== 'draft') throw new ConflictException('Only drafts can be deleted');
  await db.exec('delete from campaigns where id = $1', [id]);
  return { ok: true };
}

export async function liveAudience(id: string, raw: unknown): Promise<{ count: number; byTier: { tier: TierName; count: number }[] }> {
  const b = parse(management.CampaignAudienceBody, raw);
  const c = await loadCampaign(id);
  const aud = await audienceCount(b.audienceRules, scopeOf(c, await templateOf(c)));
  return { count: aud.count, byTier: aud.byTier };
}

export async function rewriteCampaign(id: string): Promise<management.Campaign> {
  const c = await loadCampaign(id);
  if (c.status !== 'draft') throw new ConflictException('A sent campaign cannot be changed');
  const t = await templateOf(c);
  if (!t) throw new BadRequestException('This campaign has no template to rewrite from');
  const event = c.event_id ? await loadEvent(c.event_id) : null;
  const vars = await varsFor(c.artist_id, event, c.offer);
  const current = { title: c.title, body: c.body };
  const ai = await discoCopy({
    alert: c.alert_key ? { key: c.alert_key } : null, template: { name: t.name, type: t.type, message: t.message, offer: c.offer }, variables: vars, draft: current,
    instruction: 'Write a clearly different wording from the draft, with the same facts.',
  });
  const a = fallbackCopy(t, vars, 0);
  const next = ai ?? (a.title === c.title && a.body === c.body ? fallbackCopy(t, vars, 1) : a);
  await db.exec(`update campaigns set title = $2, body = $3, copy_ai = $4 where id = $1 and status = 'draft'`, [id, next.title, next.body, Boolean(ai)]);
  return campaignView(id);
}

/**
 * Send: one transaction writes the campaign, an inbox item per audience member, the offer and its
 * recipients, the simulated results and the domain event.
 */
export async function sendCampaign(id: string): Promise<management.Campaign> {
  const speed = config().DEMO_RESULTS_SPEED;
  await tx(async (q) => {
    const c = await loadCampaign(id, q, true);
    if (c.status !== 'draft') throw new ConflictException('This campaign was already sent');
    const t = await templateOf(c, q);
    const event = c.event_id ? await loadEvent(c.event_id, q) : null;
    if (c.type === 'offer' && !event) throw new BadRequestException('This offer has no show');
    if (c.type === 'offer' && !c.offer) throw new BadRequestException('This offer campaign has no offer');

    const a = audienceQuery(c.audience_rules, scopeOf(c, t));
    await q.exec(`create temp table camp_aud on commit drop as ${a.sql}`, a.params);
    const aud = await q.query<{ tier: TierName; n: number; linked: number }>(`select tier, count(*)::int as n, count(*) filter (where linked)::int as linked from camp_aud group by 1`);
    const count = aud.reduce((s, r) => s + r.n, 0);
    if (!count) throw new BadRequestException('Nobody matches this audience');
    const byTier = TIERS.map((tier) => ({ tier, count: aud.find((r) => r.tier === tier)?.n ?? 0 }));
    const bench = t ? await benchmarkFor(t, q) : null;
    const seats = c.type === 'offer' && event ? await seatsLeft(event, q) : null;
    const forecast = bench ? forecastFor({ type: c.type, offer: c.offer }, bench, { count, linked: aud.reduce((s, r) => s + r.linked, 0), byTier }, seats) : null;
    const was = { soldPct: event?.soldPct ?? 0, pace: event?.pace ?? null, sold: event?.sold ?? 0, byTier };

    const sent = await q.one<{ sent_at: Date }>(
      `update campaigns set status = 'sent', sent_at = now(), sim_started_at = now(), audience_count = $2, forecast = $3::jsonb, was = $4::jsonb where id = $1 returning sent_at`,
      [id, count, forecast ? JSON.stringify(forecast) : null, JSON.stringify(was)],
    );
    const sentAt = sent!.sent_at.toISOString();

    let offerId: string | null = null;
    if (c.type === 'offer' && c.offer && event) {
      const o = await q.one<{ id: string }>(
        `insert into offers (campaign_id, template_id, event_id, kind, title, detail, ticket_type, window_start, window_end, discount_pct, per_fan_limit, total_cap, loyalty_bonus)
         values ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $8::timestamptz + make_interval(hours => $9::int), $10, $11, $12, $13) returning id`,
        [id, c.template_id, event.id, c.offer.kind, c.offer.title, c.offer.detail ?? '', c.offer.ticket_type, sentAt, c.offer.window_hours, c.offer.discount_pct,
         c.offer.per_fan_limit, c.offer.total_cap, c.offer.loyalty_bonus],
      );
      offerId = o!.id;
      await q.exec(`insert into offer_recipients (offer_id, user_id) select $1, id from camp_aud`, [offerId]);
    }
    await q.exec(
      `insert into fan_notifications (user_id, kind, title, body, artist_id, event_id, offer_id, campaign_id, created_at)
       select id, $1, replace($2::text, '{tier}', tier), replace($3::text, '{tier}', tier), $4, $5, $6, $7, $8::timestamptz from camp_aud`,
      [c.type === 'offer' ? 'offer' : 'push', c.title, c.body, c.artist_id, c.event_id, offerId, id, sentAt],
    );

    if (!c.is_test) await simulate(q, { id, sentAt, speed, bench, event, offer: c.offer, offerId, seats });
    await emit(q, 'campaign.sent', { roles: ['manager'] }, { campaignId: id, eventId: c.event_id, artistId: c.artist_id });
  });
  return campaignView(id);
}

/**
 * Demo-only results, deterministic per campaign id: who opens and who buys follows the template's past
 * campaigns. Everything is written now with simulated times; `visible_at` reveals it as the clock runs
 * (72 simulated hours in 72 seconds at the default speed). Accounts a person can sign in to are never simulated.
 */
async function simulate(q: Q, p: {
  id: string; sentAt: string; speed: number; bench: Awaited<ReturnType<typeof benchmarkFor>> | null; event: EventRow | null;
  offer: management.OfferSpec | null; offerId: string | null; seats: { total: number; byType: Record<string, number> } | null;
}): Promise<void> {
  const open = Math.round((p.bench?.openAvg ?? 45) * 10);
  // conversion is recorded against delivered fans; here it applies to openers
  const conv = (tier: TierName) => Math.min(1000, Math.round((((p.bench?.convAvg[tier] ?? 5) * 10) / open) * 1000));
  await q.exec(
    `create temp table camp_sim on commit drop as
     select a.id, a.tier, a.linked, u.password = '!' as generated,
            h32($1::text || 'd' || a.id) % 100 < 99 as delivered,
            h32($1::text || 'o' || a.id) % 1000 as ro,
            h32($1::text || 'c' || a.id) % 1000 as rc,
            least(${(SIM_HOURS - 1) * 3600}, -18000 * ln((h32($1::text || 'ot' || a.id) % 100000 + 1) / 100001.0)) as open_s,
            -5400 * ln((h32($1::text || 'bt' || a.id) % 100000 + 1) / 100001.0) as gap_s,
            h32($1::text || 'tt' || a.id) % 100 as rt,
            case when h32($1::text || 'q' || a.id) % 100 < 75 then 1 else 2 end as qty
     from camp_aud a join users u on u.id = a.id`,
    [p.id],
  );
  await q.exec(
    `insert into campaign_events (campaign_id, user_id, type, at)
     select $1, id, 'delivered', $2::timestamptz + interval '2 seconds' from camp_sim where delivered or not generated`,
    [p.id, p.sentAt],
  );
  await q.exec(
    `insert into campaign_events (campaign_id, user_id, type, at, visible_at)
     select $1, id, 'opened', $2::timestamptz + open_s * interval '1 second', now() + (open_s / $4::float) * interval '1 second'
     from camp_sim where generated and delivered and ro < $3::int`,
    [p.id, p.sentAt, open, p.speed],
  );
  if (!p.event || !p.offer || !p.seats) return;

  const types = p.event.ticketTypes;
  const fixed = p.offer.ticket_type ? types.findIndex((t) => t.key === p.offer!.ticket_type) + 1 : 0;
  const n = types.length;
  const cap = Math.min(p.offer.total_cap ?? 1_000_000, p.seats.total);
  await q.exec(
    `create temp table camp_buy on commit drop as
     with picks as (
       select s.id, s.tier, s.qty, least(${SIM_HOURS * 3600 - 60}, s.open_s + s.gap_s) as buy_s,
              ${fixed ? `${fixed}` : `case when s.rt < 70 then 1 when s.rt < 90 then least(2, ${n}) else least(3, ${n}) end`} as ti
       from camp_sim s
       where s.generated and s.delivered and s.ro < $1::int
         and s.rc < (case s.tier when 'Gold' then $2::int when 'Silver' then $3::int else $4::int end) * (case when s.linked then 1.0 else 0.5 end)
     ), typed as (
       select p.*, ($5::text[])[p.ti] as ticket_type, ($6::int[])[p.ti] as price, ($7::int[])[p.ti] as type_left from picks p
     ), capped as (
       select t.*, sum(qty) over (partition by ticket_type order by buy_s, id) as type_run, sum(qty) over (order by buy_s, id) as run from typed t
     )
     select id, tier, qty, buy_s, ticket_type, price from capped where type_run <= type_left and run <= $8::int`,
    [open, conv('Gold'), conv('Silver'), conv('Fan'), types.map((t) => t.key), types.map((t) => t.price_lei), types.map((t) => p.seats!.byType[t.key] ?? 0), cap],
  );
  await q.exec(
    `insert into orders (id, user_id, event_id, channel, ticket_type, qty, unit_price_lei, total_lei, campaign_id, offer_id, simulated, created_at, visible_at)
     select md5($1::text || '-order-' || b.id)::uuid, b.id, $2, 'fan_app', b.ticket_type, b.qty, b.price, b.qty * b.price + $3::int, $1::uuid, $4, true,
            $5::timestamptz + b.buy_s * interval '1 second', now() + (b.buy_s / $6::float) * interval '1 second'
     from camp_buy b`,
    [p.id, p.event.id, p.event.feeLei, p.offerId, p.sentAt, p.speed],
  );
  if (p.offer.kind === 'bundle') {
    await q.exec(
      `insert into order_addons (order_id, addon_id, price_lei)
       select md5($1::text || '-order-' || b.id)::uuid, 'after', 0 from camp_buy b where exists (select 1 from addons where id = 'after')`,
      [p.id],
    );
  }
  await q.exec(
    `insert into campaign_events (campaign_id, user_id, type, at, visible_at)
     select $1, id, 'converted', $2::timestamptz + buy_s * interval '1 second', now() + (buy_s / $3::float) * interval '1 second' from camp_buy`,
    [p.id, p.sentAt, p.speed],
  );
}

/** Share of a typical campaign's tickets sold by a given hour (fast start, long tail). */
function typicalShare(hour: number): number {
  return (1 - Math.exp(-hour / 8)) / (1 - Math.exp(-SIM_HOURS / 8));
}

export async function campaignResults(id: string): Promise<management.CampaignResults> {
  const c = await loadCampaign(id);
  if (c.status !== 'sent') throw new ConflictException('This campaign has not been sent yet');
  const speed = config().DEMO_RESULTS_SPEED;
  const hoursElapsed = c.is_seed || !c.sim_started_at ? SIM_HOURS : Math.min(SIM_HOURS, Math.round((((Date.now() - c.sim_started_at.getTime()) / 1000) * speed) / 360) / 10);

  const ev = await db.query<{ tier: TierName; delivered: number; opened: number; converted: number }>(
    `select tier_of(u.loyalty_points) as tier, count(*) filter (where e.type = 'delivered')::int as delivered,
            count(*) filter (where e.type = 'opened')::int as opened, count(*) filter (where e.type = 'converted')::int as converted
     from campaign_events e join users u on u.id = e.user_id
     where e.campaign_id = $1 and (e.visible_at is null or e.visible_at <= now()) group by 1`,
    [id],
  );
  const orders = await db.query<{ tier: TierName | null; ticket_type: string; qty: number; revenue: number; user_id: string | null; hour: number }>(
    `select tier_of(u.loyalty_points) as tier, o.ticket_type, o.qty, o.qty * o.unit_price_lei as revenue, o.user_id,
            case when o.simulated or $2::boolean then extract(epoch from o.created_at - $3::timestamptz) / 3600
                 else least($5::float, extract(epoch from o.created_at - $4::timestamptz) * $6::float / 3600) end as hour
     from sales_orders o left join users u on u.id = o.user_id where o.campaign_id = $1`,
    [id, c.is_seed, c.sent_at, c.sim_started_at ?? c.sent_at, hoursElapsed, speed],
  );
  const delivered = ev.reduce((s, r) => s + r.delivered, 0);
  const opened = ev.reduce((s, r) => s + r.opened, 0);
  const seededBuyers = ev.reduce((s, r) => s + r.converted, 0);
  const useOrders = orders.length > 0 && !c.is_seed;
  const tickets = useOrders ? orders.reduce((s, o) => s + o.qty, 0) : Math.round(seededBuyers * 1.25);
  const revenue = orders.reduce((s, o) => s + Number(o.revenue), 0);

  const event = c.event_id ? await loadEvent(c.event_id) : null;
  const mid = c.forecast && c.forecast.unit === 'tickets' ? (c.forecast.low + c.forecast.high) / 2 : tickets;
  const series = [] as { hour: number; campaign: number | null; typical: number }[];
  for (let h = 0; h <= SIM_HOURS; h += 3) {
    const done = useOrders ? orders.filter((o) => Number(o.hour) <= h).reduce((s, o) => s + o.qty, 0) : Math.round(tickets * typicalShare(h));
    series.push({ hour: h, campaign: h <= hoursElapsed || c.is_seed ? done : null, typical: Math.round(mid * typicalShare(h)) });
  }

  const whoBought = TIERS.map((tier) => {
    const e = ev.find((r) => r.tier === tier);
    const mine = orders.filter((o) => o.tier === tier);
    const buyers = useOrders ? new Set(mine.map((o) => o.user_id)).size : e?.converted ?? 0;
    return { tier, tickets: useOrders ? mine.reduce((s, o) => s + o.qty, 0) : Math.round((e?.converted ?? 0) * 1.25), buyers, delivered: e?.delivered ?? 0, ratePct: pct(buyers, e?.delivered ?? 0) };
  });
  const labels = Object.fromEntries((event?.ticketTypes ?? []).map((t) => [t.key, t.label]));
  const typeTotals = new Map<string, number>();
  for (const o of orders) typeTotals.set(o.ticket_type, (typeTotals.get(o.ticket_type) ?? 0) + o.qty);
  const byTicketType = [...typeTotals].map(([key, n]) => ({ key, label: labels[key] ?? key, tickets: n })).sort((a, b) => b.tickets - a.tickets);

  // Follow-up: the best-converting tier, across the artist's linked fans who do not hold a ticket yet.
  let followUp: management.CampaignResults['followUp'] = null;
  if (c.type === 'offer' && !c.is_seed && c.artist_id && event && event.daysOut >= 0) {
    const best = whoBought.filter((w) => w.delivered >= 20 && w.buyers > 0).sort((a, b) => b.ratePct - a.ratePct)[0];
    if (best) {
      const aud = await audienceCount(
        { follows_artist: true, bought_before: true, tiers: [best.tier], exclude_event_ticket_holders: true, push_opt_in: true },
        { artistId: c.artist_id, eventId: event.id, offerGuardDays: null },
      );
      followUp = {
        tier: best.tier, ratePct: best.ratePct, audience: aud.count,
        text: `${best.tier} fans bought most often (${best.ratePct}% of those reached). ${fmt.n(aud.count)} ${best.tier} fans linked to ${event.artist} do not have a ticket yet.`,
      };
    }
  }

  return {
    simulated: !c.is_seed, speed, hoursElapsed, complete: hoursElapsed >= SIM_HOURS,
    kpis: {
      audience: c.audience_count ?? 0, delivered, deliveredPct: pct(delivered, c.audience_count ?? 0), opened, openRatePct: pct(opened, delivered), tickets, revenue,
      forecastLabel: c.forecast ? `Forecast ${fmt.n(c.forecast.low)}–${fmt.n(c.forecast.high)} ${c.forecast.unit}` : null,
    },
    chart: { series, note: `Tickets from this campaign · first ${SIM_HOURS} hours, against a typical campaign of this kind` },
    whoBought, byTicketType, addonIncluded: c.offer?.kind === 'bundle' ? 'After-party included' : null,
    event: event ? toMetrics(event) : null, wasPct: c.was?.soldPct ?? null, wasPace: c.was?.pace ?? null, followUp,
  };
}

/** A draft to the best-converting tier, from "Tier early access" (or the first enabled offer template). */
export async function followUpCampaign(id: string, user: AuthUser): Promise<management.Campaign> {
  const results = await campaignResults(id);
  const c = await loadCampaign(id);
  if (!results.followUp || !c.event_id) throw new BadRequestException('There is no follow-up to prepare for this campaign yet');
  const offers = (await loadTemplates({ enabledOnly: true })).filter((t) => t.type === 'offer');
  const t = offers.find((x) => x.name === 'Tier early access') ?? offers.find((x) => x.id !== c.template_id) ?? offers[0];
  if (!t) throw new BadRequestException('No offer template is switched on');
  return draftCampaign({ templateId: t.id, eventId: c.event_id }, user, { tiers: [results.followUp.tier], name: `Follow-up · ${results.followUp.tier} · ${c.name}`, followUp: true });
}

/** "Send test to my Fan app": one inbox item for the caller only. No offer, no simulation. */
export async function sendTemplateTest(templateId: string, user: AuthUser): Promise<{ ok: true; campaignId: string }> {
  const t = await loadTemplate(templateId);
  const events = await loadEvent((await db.one<{ id: string }>(`select id from events where deleted_at is null and starts_at > now() order by (city = 'Iași') desc, starts_at limit 1`))?.id ?? '00000000-0000-0000-0000-000000000000');
  const vars = { ...(events ? await varsFor(events.artistId, events, t.offer) : {}), tier: 'Gold' };
  const campaignId = await tx(async (q) => {
    const c = await q.one<{ id: string }>(
      `insert into campaigns (template_id, artist_id, event_id, type, status, name, audience_rules, audience_count, title, body, is_test, created_by, sent_at)
       values ($1, $2, null, 'push', 'sent', $3, $4::jsonb, 1, $5, $6, true, $7, now()) returning id`,
      [t.id, events?.artistId ?? null, `Test · ${t.name}`, JSON.stringify(t.audience), fill(t.message.title, vars), fill(t.message.body, vars), user.id],
    );
    await q.exec(
      `insert into fan_notifications (user_id, kind, title, body, artist_id, campaign_id) values ($1, 'push', $2, $3, $4, $5)`,
      [user.id, `Test: ${fill(t.message.title, vars)}`, fill(t.message.body, vars), events?.artistId ?? null, c!.id],
    );
    await emit(q, 'campaign.sent', { userIds: [user.id] }, { campaignId: c!.id, test: true });
    return c!.id;
  });
  return { ok: true, campaignId };
}
