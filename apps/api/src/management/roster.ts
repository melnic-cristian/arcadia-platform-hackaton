import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../core/auth';
import { demoNow, demoToday, diffDays, lastDataDay } from '../core/clock';
import { config } from '../core/config';
import { db, Q, tx } from '../core/db';
import { resendArtistInvite } from '../core/mail';
import { parse } from '../core/validate';
import { management } from '../contracts';
import { emit, STAFF } from '../platform/events.service';
import { phraseFacts } from './ai';
import { behind } from './alerts';
import { changePct, DEMO_DATA, echo, fmt, inRange, pct, Range, upper } from './filters';
import { loadEvents } from './metrics';

const STEPS = ['signed_via_scout', 'added_to_roster', 'artist_app_invite', 'streaming_data', 'fan_app_page', 'first_event'] as const;

export async function rosterView(r: Range): Promise<management.RosterView> {
  const [artists, events, revenue, followers, news, growth, releases, steps] = await Promise.all([
    db.query(`select id, name, genre, status, monthly_listeners from artists where ($1::uuid[] is null or id = any($1)) order by (status = 'roster') desc, name`, [r.artistIds]),
    loadEvents({ upcomingOnly: true }),
    db.query<{ artist_id: string; revenue: number }>(
      `select e.artist_id, sum(o.qty * o.unit_price_lei)::int as revenue from sales_orders o join events e on e.id = o.event_id where ${inRange('o.created_at', 1, 2)} group by 1`, [r.from, upper(r.to)]),
    db.query<{ artist_id: string; n: number }>(`select artist_id, count(*)::int as n from follows group by 1`),
    db.query<{ artist_id: string; n: number; ok: number }>(
      `select n.artist_id, count(*)::int as n, count(*) filter (where x.sentiment > -0.1)::int as ok from news_items n join news_analysis x on x.news_id = n.id
       where n.published_at > $1::timestamptz - interval '7 days' and n.published_at <= $1::timestamptz group by 1`, [demoNow().toISOString()]),
    db.query<{ artist_id: string; now: number; before: number }>(
      `select artist_id, max(listeners) filter (where date = $1::date) as now, max(listeners) filter (where date = $1::date - 30) as before
       from analytics_channel_daily where channel = 'spotify' and date in ($1::date, $1::date - 30) group by 1`, [lastDataDay()]),
    db.query(
      `select distinct on (r.artist_id) r.artist_id, r.title, r.released_on,
              (select sum(d.plays)::int from analytics_track_daily d where d.track_id = r.lead_track_id and d.date < r.released_on + 28) as plays,
              (select sum(d.plays)::int from analytics_track_daily d where d.track_id = p.lead_track_id and d.date < p.released_on + least(28, $1::date - r.released_on)) as prev
       from releases r left join releases p on p.id = r.previous_release_id where r.released_on <= $1::date order by r.artist_id, r.released_on desc`, [demoToday()]),
    db.query<{ artist_id: string; done: number; total: number }>(`select artist_id, count(*) filter (where status = 'done')::int as done, count(*)::int as total from artist_onboarding_steps group by 1`),
  ]);
  const rows = artists.map((a) => {
    const mine = events.filter((e) => e.artistId === a.id);
    const g = growth.find((x) => x.artist_id === a.id);
    const n = news.find((x) => x.artist_id === a.id);
    const rel = releases.find((x) => x.artist_id === a.id);
    const st = steps.find((x) => x.artist_id === a.id);
    return {
      id: a.id, name: a.name, genre: a.genre, status: a.status, monthlyListeners: a.monthly_listeners, growthPct: g ? changePct(g.now, g.before) : null,
      upcomingShows: mine.length, avgSellThrough: mine.length ? Math.round((mine.reduce((s, e) => s + e.soldPct, 0) / mine.length) * 10) / 10 : null,
      ticketRevenueLei: revenue.find((x) => x.artist_id === a.id)?.revenue ?? 0, followers: followers.find((x) => x.artist_id === a.id)?.n ?? 0,
      newsTonePct: n ? pct(n.ok, n.n, 0) : null, newsMentions: n?.n ?? 0,
      lastRelease: rel ? { title: rel.title, releasedOn: rel.released_on, changePct: changePct(rel.plays ?? 0, rel.prev) } : null,
      onboarding: a.status === 'onboarding' ? { done: st?.done ?? 0, total: st?.total || 6 } : null,
    };
  });
  const established = rows.filter((x) => x.status === 'roster');
  const fastest = [...established].filter((x) => x.growthPct != null).sort((a, b) => b.growthPct! - a.growthPct!)[0];
  const late = behind(events);
  const facts = [
    fastest ? `${fastest.name} grew fastest: monthly listeners ${fmt.signed(fastest.growthPct!, 1)} in 30 days.` : '',
    late.length ? `${late.map((e) => `${e.artist} · ${e.city}`).join(' and ')} ${late.length === 1 ? 'is' : 'are'} behind the usual sales pace.` : '',
  ];
  return { demoData: DEMO_DATA, filters: echo(r), rows, insights: await phraseFacts(facts), footnote: `Ticket revenue: ${r.label.toLowerCase()}. Monthly listeners: Spotify, growth over 30 days.` };
}

function mask(email: string): string {
  const [name, domain] = email.split('@');
  if (!domain) return '•••';
  return `${name[0]}${'•'.repeat(Math.max(3, Math.min(5, name.length - 2)))}${name.length > 1 ? name[name.length - 1] : ''}@${domain}`;
}
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

export async function signings(): Promise<management.Signings> {
  const artists = await db.query(
    `select a.id, a.name, a.genre, a.home_city, a.signed_at, a.deal, a.manager_name, a.source_prospect_id, a.fan_page_enabled
     from artists a where a.status = 'onboarding' or (a.source_prospect_id is not null and exists (select 1 from artist_onboarding_steps s where s.artist_id = a.id and s.status <> 'done'))
     order by a.signed_at desc nulls last`);
  const scoutUrl = config().SCOUT_APP_URL;
  const items = await Promise.all(artists.map(async (a) => {
    const [steps, invite, event] = await Promise.all([
      db.query<{ step: string; status: string; detail: Record<string, any>; done_at: Date | null }>(`select step, status, detail, done_at from artist_onboarding_steps where artist_id = $1`, [a.id]),
      db.one<{ email: string; sent_at: Date; opened_at: Date | null; accepted_at: Date | null }>(`select email, sent_at, opened_at, accepted_at from artist_invites where artist_id = $1 order by sent_at desc limit 1`, [a.id]),
      db.one<{ title: string | null; venue: string; city: string; starts_at: Date }>(`select title, venue, city, starts_at from events where artist_id = $1 and deleted_at is null order by starts_at limit 1`, [a.id]),
    ]);
    const get = (s: string) => steps.find((x) => x.step === s);
    const done = (s: string) => get(s)?.status === 'done';
    const signed = get('signed_via_scout')?.detail ?? {};
    const view = STEPS.map((step): management.Signings['items'][number]['steps'][number] => {
      const isDone = done(step);
      switch (step) {
        case 'signed_via_scout':
          return { step, status: 'done', title: 'Signed via Talent scout', detail: `${a.signed_at ? `Signed ${fmt.dayMonth(a.signed_at)}` : 'Signed'}${a.deal ? ` · ${a.deal}` : ''}`,
            action: a.source_prospect_id ? 'view_scout_profile' : null, actionUrl: a.source_prospect_id && scoutUrl ? `${scoutUrl.replace(/\/$/, '')}/prospects/${a.source_prospect_id}` : null };
        case 'added_to_roster':
          return { step, status: 'done', title: 'Added to the roster', detail: `Label manager: ${a.manager_name ?? 'Andrei P.'}`, action: null, actionUrl: null };
        case 'artist_app_invite':
          return { step, status: isDone ? 'done' : 'waiting', title: isDone ? 'Joined the Artist app' : 'Artist app invite',
            detail: !invite ? 'No invite sent yet' : invite.accepted_at ? `Joined ${fmt.dayMonth(invite.accepted_at)}` : `Sent to ${mask(invite.email)} on ${fmt.dayMonth(invite.sent_at)} · ${invite.opened_at ? 'opened, not joined yet' : 'not opened yet'}`,
            action: isDone ? null : 'resend_invite', actionUrl: null };
        case 'streaming_data': {
          const platforms = (get(step)?.detail?.platforms as string[] | undefined) ?? [];
          return { step, status: isDone ? 'done' : 'waiting', title: 'Streaming data', detail: isDone ? `Connected${platforms.length ? `: ${platforms.join(', ')}` : ''}` : 'Waiting for the artist to connect Spotify for Artists and YouTube', action: null, actionUrl: null };
        }
        case 'fan_app_page':
          return { step, status: isDone ? 'done' : 'pending', title: 'Fan app page', detail: isDone ? 'Fans can find and follow the artist' : 'Not visible in the Fan app yet', action: isDone ? null : 'create_fan_page', actionUrl: null };
        default:
          return { step, status: isDone ? 'done' : 'pending', title: 'First event', detail: event ? `${event.venue} · ${event.city} · ${fmt.dayLong(event.starts_at)}` : 'No show booked yet', action: isDone ? null : 'add_event', actionUrl: null };
      }
    });
    const doneCount = view.filter((s) => s.status === 'done').length;
    const waiting = view.filter((s) => s.status === 'waiting').length;
    return {
      artistId: a.id, name: a.name, initials: a.name.split(/\s+/).map((w: string) => w[0]).join('').slice(0, 2).toUpperCase(), genre: a.genre, city: a.home_city,
      signedAt: a.signed_at?.toISOString() ?? null, deal: a.deal,
      scout: { name: (signed.scout as string) ?? 'Talent scout', scoreAtSigning: (signed.score as number) ?? null, prospectId: a.source_prospect_id },
      done: doneCount, total: 6 as const, waitingOnArtist: waiting,
      banner: `New signing from Talent scout: ${a.name} · ${doneCount} of 6 onboarding steps done.${waiting ? ` ${words[waiting] ?? waiting} ${waiting === 1 ? 'step is' : 'steps are'} waiting on the artist.` : ''}`,
      steps: view,
    };
  }));
  return { items: items.filter((i) => i.done < 6) };
}

/** Marks an onboarding step done and tells Management and the artist. Safe to call for artists with no steps. */
export async function completeStep(q: Q, artistId: string, step: (typeof STEPS)[number], detail: Record<string, unknown> = {}): Promise<void> {
  const n = await q.exec(
    `update artist_onboarding_steps set status = 'done', done_at = now(), detail = detail || $3::jsonb where artist_id = $1 and step = $2 and status <> 'done'`,
    [artistId, step, JSON.stringify(detail)],
  );
  if (!n) return;
  await emit(q, 'artist.onboarding_step', { roles: ['manager'], artistIds: [artistId] }, { artistId, step, status: 'done' });
  // An artist with every step done is a regular roster artist.
  await q.exec(
    `update artists set status = 'roster' where id = $1 and status = 'onboarding'
       and not exists (select 1 from artist_onboarding_steps where artist_id = $1 and status <> 'done')`, [artistId]);
}

async function artistOr404(id: string, q: Q = db) {
  const a = await q.one<{ id: string; name: string }>('select id, name from artists where id = $1', [id]);
  if (!a) throw new NotFoundException('Artist not found');
  return a;
}

export async function resendInvite(artistId: string): Promise<{ sentAt: string }> {
  const inv = await tx(async (q) => {
    await artistOr404(artistId, q);
    const inv = await q.one<{ id: string; sent_at: Date }>(
      `update artist_invites set sent_at = now() where id = (select id from artist_invites where artist_id = $1 and accepted_at is null order by sent_at desc limit 1) returning id, sent_at`, [artistId]);
    if (!inv) throw new BadRequestException('There is no open invite for this artist');
    await emit(q, 'artist.invite_sent', { roles: STAFF }, { artistId, inviteId: inv.id });
    return inv;
  });
  void resendArtistInvite(inv.id);
  return { sentAt: inv.sent_at.toISOString() };
}

export async function createFanPage(artistId: string): Promise<{ ok: true }> {
  await tx(async (q) => {
    await artistOr404(artistId, q);
    await q.exec(`update artists set fan_page_enabled = true where id = $1`, [artistId]);
    await emit(q, 'artist.fan_page_created', { roles: ['manager'] }, { artistId });
    await completeStep(q, artistId, 'fan_app_page');
  });
  return { ok: true };
}

function slug(label: string): string {
  return label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'ticket';
}

export async function createEvent(raw: unknown, user: AuthUser): Promise<{ eventId: string | null; scheduleId: string }> {
  const b = parse(management.CreateEvent, raw);
  const today = demoToday();
  if (b.date < today) throw new BadRequestException('The show date is in the past');
  const typeTotal = b.ticketTypes.reduce((s, t) => s + t.capacity, 0);
  if (typeTotal > b.capacity) throw new BadRequestException('Ticket types add up to more than the capacity');
  const keys = new Set<string>();
  const types = b.ticketTypes.map((t) => {
    let key = t.key ?? slug(t.label);
    while (keys.has(key)) key += '_2';
    keys.add(key);
    return { key, label: t.label, capacity: t.capacity, price_lei: t.priceLei, description: t.label };
  });
  return tx(async (q) => {
    const artist = await artistOr404(b.artistId, q);
    const title = b.title.trim() || null;
    let eventId: string | null = null;
    if (b.saleStatus === 'on_sale') {
      // Usual pace: the shape of the closest-capacity seeded show, stretched to this show's sales window (it opens today).
      const like = await q.one<{ usual_pace_curve: [number, number][]; fee_lei: number }>(
        `select usual_pace_curve, fee_lei from events where is_seed order by abs(capacity - $1::int) limit 1`, [b.capacity]);
      const daysOut = Math.max(1, diffDays(b.date, lastDataDay()));
      const src = like?.usual_pace_curve ?? [[100, 0], [0, 100]];
      const span = Math.max(...src.map((p) => p[0])) || 1;
      const curve = src.map(([d, p]) => [Math.round((d / span) * daysOut), p] as [number, number]);
      const e = await q.one<{ id: string }>(
        `insert into events (artist_id, title, venue, city, starts_at, doors, about, price_lei, fee_lei, capacity, ticket_types, usual_pace_curve, sales_open_at, sale_status)
         values ($1, $2, $3, $4, ($5 || ' ' || $6)::timestamp at time zone 'Europe/Bucharest', $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb, now(), 'on_sale') returning id`,
        [b.artistId, title, b.venue, b.city, b.date, b.doors, `${artist.name} live at ${b.venue}, ${b.city}.`, Math.min(...types.map((t) => t.price_lei)), like?.fee_lei ?? 15, b.capacity,
         JSON.stringify(types), JSON.stringify(curve)],
      );
      eventId = e!.id;
    }
    const s = await q.one<{ id: string }>(
      `insert into artist_schedule (artist_id, event_id, kind, status, title, venue, city, starts_at, on_sale_at, set_time, day_plan, contacts, riders, created_by)
       values ($1, $2, 'show', $3, $4, $5, $6, ($7 || ' ' || $8)::timestamp at time zone 'Europe/Bucharest', $9, $10, $11::jsonb, $12::jsonb, '[]', $13) returning id`,
      [b.artistId, eventId, b.saleStatus === 'on_sale' ? 'on_sale' : 'draft', title ?? `${artist.name} · ${b.city}`, b.venue, b.city, b.date, b.doors, eventId ? new Date() : null, b.setTime || null,
       JSON.stringify([{ time: b.doors, title: 'Doors', detail: '' }, ...(b.setTime ? [{ time: b.setTime.slice(0, 5), title: 'Your set', detail: '' }] : [])]),
       JSON.stringify([{ role: 'Tour manager', name: 'Ioana M.', phone: '+40 7•• ••• 312' }]), user.id],
    );
    if (eventId && b.notifyFollowers) {
      await q.exec(
        `insert into fan_notifications (user_id, kind, title, body, artist_id, event_id)
         select f.user_id, 'show', $2, $3, $1, $4 from follows f join users u on u.id = f.user_id where f.artist_id = $1 and u.push_opt_in and u.deleted_at is null`,
        [b.artistId, `New show: ${artist.name} in ${b.city}`, `${b.venue}, ${fmt.dayLong(new Date(b.date + 'T12:00:00Z'))}. Tickets are on sale now.`, eventId],
      );
    }
    await emit(q, 'event.created', { roles: ['manager'], artistIds: [b.artistId] }, { eventId, artistId: b.artistId, scheduleId: s!.id });
    if (eventId) await completeStep(q, b.artistId, 'first_event');
    return { eventId, scheduleId: s!.id };
  });
}

export async function patchSchedule(id: string, raw: unknown): Promise<{ ok: true }> {
  const b = parse(management.SchedulePatch, raw);
  await tx(async (q) => {
    const s = await q.one<{ artist_id: string }>(
      `update artist_schedule set title = coalesce($2::text, title), set_time = coalesce($3::text, set_time), day_plan = coalesce($4::jsonb, day_plan),
              contacts = coalesce($5::jsonb, contacts), riders = coalesce($6::jsonb, riders), updated_at = now() where id = $1 returning artist_id`,
      [id, b.title ?? null, b.setTime ?? null, b.dayPlan ? JSON.stringify(b.dayPlan) : null, b.contacts ? JSON.stringify(b.contacts) : null, b.riders ? JSON.stringify(b.riders) : null],
    );
    if (!s) throw new NotFoundException('Schedule entry not found');
    await emit(q, 'schedule.updated', { artistIds: [s.artist_id] }, { artistId: s.artist_id, scheduleId: id });
  });
  return { ok: true };
}
