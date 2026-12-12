import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../core/auth';
import { config } from '../core/config';
import { demoNow, demoToday, diffDays, localDate } from '../core/clock';
import { db, Q, tx } from '../core/db';
import { randomCode } from '../core/ids';
import { resendArtistInvite, sendArtistInvite } from '../core/mail';
import { parse } from '../core/validate';
import { scout } from '../contracts';
import { emit, STAFF } from '../platform/events.service';
import { dayMonth, loadRow, loadRows, METRIC, n, Row, rowView, spikeSince } from './prospects';

const STAGE_LABEL: Record<string, string> = { discovered: 'Discovered', contacted: 'Contacted', negotiating: 'Negotiating', signed: 'Signed', passed: 'Passed' };
export const METHOD_LABEL: Record<string, string> = {
  youtube_business_email: 'YouTube business e-mail', instagram_dm: 'Instagram DM', linktree_form: 'Linktree form', phone_other: 'Phone or other', management_email: 'Management e-mail',
};

interface LogRow { id: string; prospect_id: string; kind: string; method: string | null; note: string | null; meta: Record<string, any>; at: Date; by: string | null }

function logText(l: LogRow): string {
  switch (l.kind) {
    case 'added': return l.note ?? 'Added to the pipeline';
    case 'outreach': return `Outreach · ${METHOD_LABEL[l.method ?? ''] ?? 'Other'}${l.note ? ` · ${l.note}` : ''}`;
    case 'stage': return `Moved to ${STAGE_LABEL[l.meta?.stageTo] ?? l.meta?.stageTo ?? 'a new stage'}`;
    case 'spike': return `Spike logged · ${l.note ?? ''}`.replace(/ · $/, '');
    case 'signed': return l.note ?? 'Marked as signed';
    default: return l.note ?? '';
  }
}
const logView = (l: LogRow): scout.LogEntry => ({
  id: l.id, kind: l.kind, method: l.method, note: l.note, at: l.at.toISOString(), by: l.by, fromDisco: Boolean(l.meta?.fromDisco), text: logText(l),
});

async function logs(prospectIds: string[], q: Q = db): Promise<LogRow[]> {
  if (!prospectIds.length) return [];
  return q.query<LogRow>(
    `select l.id, l.prospect_id, l.kind, l.method, l.note, l.meta, l.at, coalesce(nullif(u.display_name, ''), u.first_name) as by
     from scout_log l left join users u on u.id = l.user_id where l.prospect_id = any($1::uuid[]) order by l.at desc, l.id`, [prospectIds]);
}

export function cardOf(r: Row, last: LogRow | undefined): scout.PipelineCard {
  const since = r.stageSince ?? r.signedAt ?? r.trackedSince;
  let lastActivity = r.stage === 'signed' ? 'Now tracked in Management' : 'No activity yet';
  if (last && r.stage !== 'signed') {
    const today = localDate(last.at) === demoToday() || last.at > demoNow();
    lastActivity = last.kind === 'spike' && today ? `Spike logged today · ${last.note ?? ''}`.replace(/ · $/, '') : `${logText(last)} · ${today ? 'today' : dayMonth(last.at)}`;
  }
  return { ...rowView(r), daysInStage: Math.max(0, diffDays(demoToday(), localDate(since))), lastActivity, signedArtistId: r.signedArtistId };
}

async function card(userId: string, id: string, q: Q = db): Promise<scout.PipelineCard> {
  const r = await loadRow(userId, id, 30, q);
  return cardOf(r, (await logs([id], q))[0]);
}

export async function pipeline(user: AuthUser): Promise<scout.Pipeline> {
  const rows = await loadRows(user.id, 30, `p.stage in ('discovered', 'contacted', 'negotiating', 'signed')`);
  const all = await logs(rows.map((r) => r.id));
  const stages = ['discovered', 'contacted', 'negotiating', 'signed'] as const;
  const columns = stages.map((stage) => ({
    stage,
    cards: rows.filter((r) => r.stage === stage)
      .sort((a, b) => (b.stageSince?.getTime() ?? 0) - (a.stageSince?.getTime() ?? 0))
      .map((r) => cardOf(r, all.find((l) => l.prospect_id === r.id))),
  }));
  return { columns, total: rows.length };
}

export async function cardDetail(user: AuthUser, id: string, q: Q = db): Promise<scout.CardDetail> {
  const r = await loadRow(user.id, id, 30, q);
  const [log, contacts] = await Promise.all([
    logs([id], q),
    q.query(`select kind, display, source, confidence from scout_contact_methods where prospect_id = $1 order by sort_order`, [id]),
  ]);
  return {
    card: cardOf(r, log[0]), log: log.map(logView),
    contacts: contacts.map((c) => ({ kind: c.kind, label: METHOD_LABEL[c.kind] ?? c.kind, display: c.display, source: c.source, confidence: c.confidence })),
  };
}

async function addLog(q: Q, prospectId: string, userId: string, kind: string, o: { method?: string; note?: string | null; meta?: Record<string, unknown>; at?: string } = {}): Promise<void> {
  await q.exec(`insert into scout_log (prospect_id, user_id, kind, method, note, meta, at) values ($1, $2, $3, $4, $5, $6::jsonb, coalesce($7::timestamptz, now()))`,
    [prospectId, userId, kind, o.method ?? null, o.note ?? null, JSON.stringify(o.meta ?? {}), o.at ?? null]);
}

/** Moves a prospect to a stage and logs it. Returns false when nothing changed. */
async function moveTo(q: Q, user: AuthUser, id: string, stage: string | null, o: { fromDisco?: boolean; note?: string } = {}): Promise<boolean> {
  const p = await q.one<{ stage: string | null }>(`select stage from scout_prospects where id = $1 for update`, [id]);
  if (!p) throw new NotFoundException('Artist not found');
  if (p.stage === 'signed') throw new BadRequestException('This artist is signed and now tracked in Management');
  if (p.stage === stage) return false;
  await q.exec(`update scout_prospects set stage = $2, stage_since = now(), owner_user_id = $3, updated_at = now() where id = $1`, [id, stage, stage ? user.id : null]);
  if (stage && !p.stage) await addLog(q, id, user.id, 'added', { note: o.note ?? (o.fromDisco ? 'Added from a Disco suggestion' : 'Added to the pipeline'), meta: { fromDisco: Boolean(o.fromDisco), stageTo: stage } });
  else await addLog(q, id, user.id, 'stage', { note: stage ? null : 'Removed from the pipeline', meta: { stageFrom: p.stage, stageTo: stage } });
  await emit(q, 'scout.stage_changed', { roles: ['scout'] }, { prospectId: id, stage });
  return true;
}

export async function setStage(user: AuthUser, id: string, raw: unknown): Promise<scout.PipelineCard | null> {
  const b = parse(scout.StageBody, raw);
  return tx(async (q) => {
    await moveTo(q, user, id, b.stage);
    return b.stage && b.stage !== 'passed' ? card(user.id, id, q) : null;
  });
}

export async function addNote(user: AuthUser, id: string, raw: unknown): Promise<scout.CardDetail> {
  const b = parse(scout.NoteBody, raw);
  await loadRow(user.id, id);
  await addLog(db, id, user.id, 'note', { note: b.note });
  return cardDetail(user, id);
}

/** A record of outreach done outside the app. Nothing is sent from here. */
export async function logOutreach(user: AuthUser, id: string, raw: unknown): Promise<scout.CardDetail> {
  const b = parse(scout.OutreachBody, raw);
  if (b.date > demoToday() && b.date > localDate(new Date())) throw new BadRequestException('The outreach date is in the future');
  return tx(async (q) => {
    await loadRow(user.id, id, 30, q);
    const today = b.date === demoToday() || b.date === localDate(new Date());
    await addLog(q, id, user.id, 'outreach', { method: b.method, note: b.note || null, at: today ? undefined : `${b.date}T12:00:00+02:00` });
    await moveTo(q, user, id, b.stageAfter);
    await emit(q, 'scout.outreach_logged', { roles: ['scout'] }, { prospectId: id, stage: b.stageAfter });
    return cardDetail(user, id, q);
  });
}

// ---- spikes
const short = (metric: string): string => ({ youtube_subscribers: 'YouTube subs', spotify_followers: 'Spotify followers', tiktok_sound_uses: 'sound uses' })[metric] ?? (METRIC[metric]?.label ?? metric);

export async function logSpike(user: AuthUser, spikeId: string): Promise<scout.PipelineCard> {
  return tx(async (q) => {
    const s = await q.one<{ prospect_id: string; metric: string; delta: number; logged_at: Date | null }>(`select prospect_id, metric, delta, logged_at from scout_spikes where id = $1 for update`, [spikeId]);
    if (!s) throw new NotFoundException('Spike not found');
    if (!s.logged_at) {
      // Not in the pipeline yet: Disco's suggestion adds the artist first.
      const p = await q.one<{ stage: string | null }>(`select stage from scout_prospects where id = $1`, [s.prospect_id]);
      if (!p?.stage || p.stage === 'passed') await moveTo(q, user, s.prospect_id, 'discovered', { fromDisco: true });
      await addLog(q, s.prospect_id, user.id, 'spike', { note: `+${n(s.delta)} ${short(s.metric)}`, meta: { fromDisco: true, spikeId } });
      await q.exec(`update scout_spikes set logged_at = now(), logged_by = $2 where id = $1`, [spikeId, user.id]);
      await emit(q, 'scout.stage_changed', { roles: ['scout'] }, { prospectId: s.prospect_id, spikeId });
    }
    return card(user.id, s.prospect_id, q);
  });
}

// ---- sign
const mask = (email: string): string => {
  const [name, domain] = email.split('@');
  if (!domain) return '•••';
  return `${name[0]}•••••${name.length > 1 ? name[name.length - 1] : ''}@${domain}`;
};
const inviteUrl = (code: string): string => `${config().ARTIST_APP_URL.replace(/\/$/, '')}/invite/${code}`;
const slugify = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** One transaction. Signing the same prospect twice returns the first result. */
export async function sign(user: AuthUser, id: string, raw: unknown): Promise<scout.SignResult> {
  const b = parse(scout.SignBody, raw);
  let mail: Parameters<typeof sendArtistInvite>[0] | null = null;
  const result = await tx(async (q): Promise<scout.SignResult> => {
    const p = await q.one(`select id, pseudonym, genre, city, score, stage, signed_artist_id from scout_prospects where id = $1 for update`, [id]);
    if (!p) throw new NotFoundException('Artist not found');
    if (p.signed_artist_id) {
      const inv = await q.one<{ id: string; code: string }>(`select id, code from artist_invites where artist_id = $1 order by sent_at desc limit 1`, [p.signed_artist_id]);
      const done = await q.one<{ n: number }>(`select count(*)::int as n from artist_onboarding_steps where artist_id = $1 and status = 'done'`, [p.signed_artist_id]);
      return { artistId: p.signed_artist_id, inviteId: inv?.id ?? '', inviteUrl: inv ? inviteUrl(inv.code) : '', onboardingDone: done?.n ?? 0 };
    }
    if (await q.one(`select 1 from artists where lower(name) = lower($1)`, [p.pseudonym])) throw new BadRequestException('An artist with this name is already on the roster');
    const scoutName = (await q.one<{ name: string }>(`select coalesce(nullif(display_name, ''), first_name, 'Talent scout') as name from users where id = $1`, [user.id]))!.name;
    const signedAt = `${b.signedOn}T12:00:00+02:00`;
    const artist = await q.one<{ id: string }>(
      `insert into artists (name, slug, genre, status, signed_at, deal, manager_name, home_city, fan_page_enabled, source_prospect_id)
       values ($1, $2, $3, 'onboarding', $4, $5, $6, $7, false, $8) returning id`,
      [p.pseudonym, slugify(p.pseudonym), p.genre, signedAt, b.deal, b.labelManager, p.city, id],
    );
    const artistId = artist!.id;
    const steps: [string, string, Record<string, unknown>, boolean][] = [
      ['signed_via_scout', 'done', { scout: scoutName, score: p.score, prospectId: id }, true], ['added_to_roster', 'done', { manager: b.labelManager }, true],
      ['artist_app_invite', 'waiting_artist', {}, false], ['streaming_data', 'waiting_artist', {}, false], ['fan_app_page', 'pending', {}, false], ['first_event', 'pending', {}, false],
    ];
    for (const [step, status, detail, done] of steps) {
      await q.exec(`insert into artist_onboarding_steps (artist_id, step, status, detail, done_at) values ($1, $2, $3, $4::jsonb, $5)`, [artistId, step, status, JSON.stringify(detail), done ? new Date() : null]);
    }
    const invite = await q.one<{ id: string; code: string }>(
      `insert into artist_invites (artist_id, email, code, invited_by, expires_at) values ($1, $2, $3, $4, now() + interval '30 days') returning id, code`,
      [artistId, b.inviteEmail.toLowerCase(), randomCode(10), user.id]);
    for (const [platform, status] of [['spotify_for_artists', 'not_connected'], ['youtube', 'not_connected'], ['apple_music_for_artists', 'not_connected'], ['tiktok', 'automatic']]) {
      await q.exec(`insert into artist_platform_connections (artist_id, platform, status) values ($1, $2, $3)`, [artistId, platform, status]);
    }
    // The score is frozen at signing.
    await q.exec(
      `update scout_prospects set stage = 'signed', stage_since = now(), signed_artist_id = $2, signed_at = $3, deal = $4, score_at_signing = score, owner_user_id = $5, updated_at = now() where id = $1`,
      [id, artistId, signedAt, b.deal, user.id]);
    await addLog(q, id, user.id, 'signed', { note: `Marked as signed · ${b.deal}`, meta: { stageFrom: p.stage, stageTo: 'signed' } });
    await emit(q, 'artist.signed', { roles: STAFF }, { artistId, prospectId: id, inviteId: invite!.id });
    await emit(q, 'artist.invite_sent', { roles: STAFF }, { artistId, inviteId: invite!.id });
    await emit(q, 'scout.stage_changed', { roles: ['scout'] }, { prospectId: id, stage: 'signed' });
    mail = { to: b.inviteEmail, artistName: p.pseudonym, invitedBy: scoutName, url: inviteUrl(invite!.code) };
    return { artistId, inviteId: invite!.id, inviteUrl: inviteUrl(invite!.code), onboardingDone: 2 };
  });
  if (mail) sendArtistInvite(mail);
  return result;
}

export async function signed(): Promise<scout.SignedRow[]> {
  const rows = await db.query(
    `select p.id, p.pseudonym, p.initials, p.genre, p.city, p.signed_at, p.deal, p.score_at_signing, p.signed_artist_id,
            coalesce(nullif(u.display_name, ''), u.first_name, 'Talent scout') as scout_name,
            i.email, i.code, i.sent_at, i.opened_at, i.accepted_at,
            exists (select 1 from artist_platform_connections c where c.artist_id = p.signed_artist_id and c.platform = 'spotify_for_artists' and c.status = 'connected') as connected,
            (select count(*) from artist_onboarding_steps s where s.artist_id = p.signed_artist_id and s.status = 'done')::int as done
     from scout_prospects p left join users u on u.id = p.owner_user_id
     left join lateral (select * from artist_invites i where i.artist_id = p.signed_artist_id order by i.sent_at desc limit 1) i on true
     where p.stage = 'signed' and p.signed_artist_id is not null order by p.signed_at desc`);
  return rows.map((r) => ({
    prospectId: r.id, artistId: r.signed_artist_id, pseudonym: r.pseudonym, initials: r.initials, genre: r.genre, city: r.city, signedAt: r.signed_at.toISOString(), deal: r.deal,
    scoutName: r.scout_name, scoreAtSigning: r.score_at_signing,
    invite: r.email ? {
      status: r.accepted_at ? 'accepted' as const : r.opened_at ? 'opened' as const : 'not_opened' as const, sentTo: mask(r.email), sentAt: r.sent_at.toISOString(),
      inviteUrl: r.accepted_at ? null : inviteUrl(r.code),
    } : null,
    streamingData: r.connected ? 'connected' as const : 'waiting' as const, onboardingDone: r.done,
  }));
}

/** "Resend" on the Signed page. E-mails the invite again when mail is set up; the link and QR code stay on the page. */
export async function resendInvite(prospectId: string): Promise<{ sentAt: string }> {
  const inv = await tx(async (q) => {
    const inv = await q.one<{ id: string; artist_id: string; sent_at: Date }>(
      `update artist_invites set sent_at = now() where id = (
         select i.id from artist_invites i join scout_prospects p on p.signed_artist_id = i.artist_id where p.id = $1 and i.accepted_at is null order by i.sent_at desc limit 1)
       returning id, artist_id, sent_at`, [prospectId]);
    if (!inv) throw new BadRequestException('There is no open invite for this artist');
    await emit(q, 'artist.invite_sent', { roles: STAFF }, { artistId: inv.artist_id, inviteId: inv.id });
    return inv;
  });
  void resendArtistInvite(inv.id);
  return { sentAt: inv.sent_at.toISOString() };
}
export { spikeSince };
