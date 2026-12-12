import { NotFoundException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import type { AuthUser } from '../core/auth';
import { config } from '../core/config';
import { demoNow, demoToday } from '../core/clock';
import { db, tx } from '../core/db';
import { fan } from '../contracts';
import { emit } from '../platform/events.service';
import { activeOffers, loadEvents, offerSummary, tierOf, view } from './events';
import { momentsFor } from './moments';

// ---- tickets
interface TicketRow { id: string; event_id: string; label: string; ticket_type: string; status: fan.FanTicket['status']; seat_index: number; extras: string[] }

async function ticketRows(userId: string): Promise<TicketRow[]> {
  return db.query<TicketRow>(
    `select t.id, t.event_id, t.label, t.ticket_type, t.status, t.seat_index,
            coalesce((select array_agg(a.title order by a.sort_order) from order_addons oa join addons a on a.id = oa.addon_id where oa.order_id = t.order_id), '{}') as extras
     from tickets t where t.user_id = $1 order by t.event_id, t.seat_index, t.created_at`,
    [userId],
  );
}
const ticketView = (t: TicketRow, i: number, n: number): fan.FanTicket => ({
  id: t.id, label: t.label, ticketType: t.ticket_type, status: t.status, seatIndex: t.seat_index, extras: t.extras, position: `Ticket ${i + 1} of ${n}`,
});

export async function tickets(user: AuthUser, scope: 'upcoming' | 'past'): Promise<fan.FanTicketGroup[]> {
  const rows = await ticketRows(user.id);
  if (!rows.length) return [];
  const events = await loadEvents(user.id, { ids: [...new Set(rows.map((r) => r.event_id))], upcomingOnly: scope === 'upcoming', pastOnly: scope === 'past' });
  const groups = events.map((e) => {
    const mine = rows.filter((r) => r.event_id === e.id);
    return { event: view(e), tickets: mine.map((t, i) => ticketView(t, i, mine.length)) };
  });
  return scope === 'past' ? groups.reverse() : groups;
}

/** QR payload: the ticket id and a short signature, so a made-up id does not scan. */
function qr(ticketId: string): string {
  return `${ticketId}.${createHmac('sha256', config().JWT_SECRET).update(`ticket:${ticketId}`).digest('base64url').slice(0, 22)}`;
}

export async function ticket(user: AuthUser, id: string): Promise<fan.FanTicketDetail> {
  const rows = await ticketRows(user.id);
  const t = rows.find((r) => r.id === id);
  if (!t) throw new NotFoundException('Ticket not found');
  const [e] = await loadEvents(user.id, { ids: [t.event_id] });
  if (!e) throw new NotFoundException('Ticket not found');
  const mine = rows.filter((r) => r.event_id === t.event_id);
  const u = await db.one<{ name: string }>(`select coalesce(nullif(display_name, ''), first_name, 'Fan') as name from users where id = $1`, [user.id]);
  return { ...ticketView(t, mine.indexOf(t), mine.length), event: view(e), qr: qr(t.id), holder: u?.name ?? 'Fan' };
}

// ---- inbox
export const unreadCount = async (userId: string): Promise<number> =>
  (await db.one<{ n: number }>(`select count(*)::int as n from fan_notifications where user_id = $1 and read_at is null`, [userId]))?.n ?? 0;

export async function inbox(user: AuthUser): Promise<fan.Inbox> {
  const rows = await db.query(
    `select n.id, n.kind, n.title, n.body, n.created_at, n.read_at, a.name as artist, n.event_id, n.offer_id, n.media_id
     from fan_notifications n left join artists a on a.id = n.artist_id where n.user_id = $1 order by n.created_at desc, n.id limit 100`,
    [user.id],
  );
  return {
    items: rows.map((n) => ({
      id: n.id, kind: n.kind, title: n.title, body: n.body, createdAt: n.created_at.toISOString(), readAt: n.read_at?.toISOString() ?? null,
      artist: n.artist, eventId: n.event_id, offerId: n.offer_id, mediaId: n.media_id,
    })),
    unread: await unreadCount(user.id),
  };
}

export async function markRead(user: AuthUser, id: string): Promise<{ ok: true }> {
  await tx(async (q) => {
    const n = await q.one<{ campaign_id: string | null; was_unread: boolean }>(
      `update fan_notifications n set read_at = coalesce(n.read_at, now()) from (select id, read_at from fan_notifications where id = $1 and user_id = $2 for update) old
       where n.id = old.id returning n.campaign_id, old.read_at is null as was_unread`,
      [id, user.id],
    );
    if (!n) throw new NotFoundException('Message not found');
    // A real open counts in the campaign's results.
    if (n.campaign_id && n.was_unread) {
      await q.exec(
        `insert into campaign_events (campaign_id, user_id, type) select $1::uuid, $2::uuid, 'opened' where exists (select 1 from campaigns where id = $1::uuid)
         on conflict (campaign_id, user_id, type) do update set at = now(), visible_at = null where campaign_events.visible_at > now()`,
        [n.campaign_id, user.id],
      );
    }
  });
  return { ok: true };
}

// ---- artists and follows
async function artistRows(userId: string, id?: string) {
  return db.query(
    `select a.id, a.name, a.genre, a.bio, (select count(*) from follows f where f.artist_id = a.id)::int as followers,
            exists (select 1 from follows f where f.user_id = $1::uuid and f.artist_id = a.id) as following,
            (select jsonb_build_object('eventId', e.id, 'city', e.city, 'startsAt', e.starts_at) from events e
              where e.artist_id = a.id and e.deleted_at is null and e.sale_status in ('on_sale', 'sold_out') and e.starts_at >= $3::timestamptz order by e.starts_at limit 1) as next_show
     from artists a where a.fan_page_enabled and ($2::uuid is null or a.id = $2::uuid) order by a.name`,
    [userId, id ?? null, demoNow().toISOString()],
  );
}
const artistView = (a: any): fan.FanArtist => ({
  id: a.id, name: a.name, genre: a.genre, following: a.following, followers: a.followers,
  nextShow: a.next_show ? { eventId: a.next_show.eventId, city: a.next_show.city, startsAt: new Date(a.next_show.startsAt).toISOString() } : null,
});

export async function artists(user: AuthUser): Promise<fan.FanArtist[]> {
  return (await artistRows(user.id)).map(artistView);
}
async function artistOne(userId: string, id: string) {
  const [a] = await artistRows(userId, id);
  if (!a) throw new NotFoundException('Artist not found');
  return a;
}
export async function artistProfile(user: AuthUser, id: string): Promise<fan.FanArtistProfile> {
  const a = await artistOne(user.id, id);
  const [upcoming, release] = await Promise.all([
    loadEvents(user.id, { artistId: id, upcomingOnly: true }),
    db.one<{ title: string; released_on: string; kind: string }>(`select title, released_on, kind from releases where artist_id = $1 and released_on <= $2::date order by released_on desc limit 1`, [id, demoToday()]),
  ]);
  return { ...artistView(a), bio: a.bio, upcoming: upcoming.map(view), latestRelease: release ? { title: release.title, releasedOn: release.released_on, kind: release.kind } : null };
}

export async function setFollow(user: AuthUser, artistId: string, following: boolean): Promise<fan.FanArtist> {
  await artistOne(user.id, artistId);
  await tx(async (q) => {
    let changed: boolean;
    if (following) {
      // Following again after removing a seeded follow puts the original row back.
      const old = await q.one<{ followed_at: Date }>(`delete from follow_removals where user_id = $1 and artist_id = $2 returning followed_at`, [user.id, artistId]);
      changed = (await q.exec(
        `insert into follows (user_id, artist_id, is_seed, created_at) values ($1, $2, $3, coalesce($4::timestamptz, now())) on conflict do nothing`,
        [user.id, artistId, Boolean(old), old?.followed_at ?? null])) > 0;
    } else {
      const gone = await q.one<{ is_seed: boolean; created_at: Date }>(`delete from follows where user_id = $1 and artist_id = $2 returning is_seed, created_at`, [user.id, artistId]);
      changed = Boolean(gone);
      if (gone?.is_seed) await q.exec(`insert into follow_removals (user_id, artist_id, followed_at) values ($1, $2, $3) on conflict do nothing`, [user.id, artistId, gone.created_at]);
    }
    if (changed) await emit(q, 'follow.changed', { roles: ['manager'] }, { artistId, following });
  });
  return artistView(await artistOne(user.id, artistId));
}

// ---- loyalty and home
const PERKS: Record<string, string[]> = {
  Fan: ['Offers from the artists you follow', 'Your tickets and show reminders in one place'],
  Silver: ['Everything in Fan', 'Early access to selected shows', 'Bundle offers when a show has seats left'],
  Gold: ['Everything in Silver', 'First pick of VIP tickets', 'Gold-only early access'],
};

async function me(userId: string) {
  const u = await db.one<{ first_name: string | null; display_name: string | null; city: string; loyalty_points: number }>(
    `select first_name, display_name, city, loyalty_points from users where id = $1`, [userId]);
  if (!u) throw new NotFoundException('Account not found');
  return u;
}

export async function loyalty(user: AuthUser): Promise<fan.Loyalty> {
  const u = await me(user.id);
  const tier = tierOf(u.loyalty_points);
  const next = tier === 'Gold' ? null : tier === 'Silver' ? { name: 'Gold', at: 500 } : { name: 'Silver', at: 200 };
  return {
    tier, points: u.loyalty_points, toNext: next ? next.at - u.loyalty_points : null, nextTier: next?.name ?? null, perks: PERKS[tier],
    nextPerks: next ? PERKS[next.name].filter((x) => !x.startsWith('Everything in')) : [],
    howToEarn: [{ label: 'Each show you go to', points: 100 }, { label: 'An order with an add-on', points: 20 }, { label: 'Claiming an offer with a bonus', points: 20 }],
    tiers: [{ name: 'Fan', from: 0 }, { name: 'Silver', from: 200 }, { name: 'Gold', from: 500 }],
    history: await pointsHistory(user.id),
  };
}

const REASON: Record<string, string> = { offer: 'Offer claimed', addon: 'Order with an add-on' };

/**
 * The ledger, joined to the order's show. Points from before the ledger existed (sign-up bonus, seed) have no rows:
 * they show as one "Starting points" line dated at sign-up, so the list always adds up to the balance.
 */
async function pointsHistory(userId: string): Promise<fan.Loyalty['history']> {
  const [rows, totals] = await Promise.all([
    db.query(
      `select l.id, l.points, l.reason, l.created_at, a.name as artist, e.venue, o.qty
       from loyalty_ledger l left join orders o on o.id = l.order_id left join events e on e.id = o.event_id left join artists a on a.id = e.artist_id
       where l.user_id = $1 order by l.created_at desc limit 20`, [userId]),
    db.one<{ points: number; ledger: number; created_at: Date }>(
      `select u.loyalty_points as points, u.created_at, coalesce((select sum(points) from loyalty_ledger where user_id = u.id), 0)::int as ledger
       from users u where u.id = $1`, [userId]),
  ]);
  const history: fan.Loyalty['history'] = rows.map((r) => ({
    id: r.id, points: r.points, at: r.created_at.toISOString(),
    label: [REASON[r.reason] ?? 'Points', r.artist].filter(Boolean).join(' · '),
    detail: [r.venue, r.qty ? `${r.qty} ticket${r.qty === 1 ? '' : 's'}` : null].filter(Boolean).join(' · '),
  }));
  const opening = totals ? totals.points - totals.ledger : 0;
  if (opening > 0 && history.length < 20) {
    history.push({ id: `start-${userId}`, points: opening, at: totals!.created_at.toISOString(), label: 'Starting points', detail: 'Added when the account was created' });
  }
  return history;
}

export async function home(user: AuthUser): Promise<fan.FanHome> {
  const [u, events, offers, moments, unread] = await Promise.all([me(user.id), loadEvents(user.id, { upcomingOnly: true }), activeOffers(user.id), momentsFor(user.id), unreadCount(user.id)]);
  const next = events.find((e) => e.owned > 0) ?? events.find((e) => e.following) ?? null;
  let addonsLabel: string | null = null;
  if (next?.owned) {
    const extras = [...new Set((await ticketRows(user.id)).filter((t) => t.event_id === next.id).flatMap((t) => t.extras))];
    addonsLabel = extras.length ? extras.join(' · ') : null;
  }
  const comingUp = [...events].sort((a, b) => Number(b.city === u.city) - Number(a.city === u.city) || a.startsAt.localeCompare(b.startsAt)).slice(0, 6);
  return {
    greetingName: u.first_name ?? u.display_name ?? 'there', tier: tierOf(u.loyalty_points), points: u.loyalty_points, city: u.city,
    nextShow: next ? { ...view(next), tickets: next.owned, addonsLabel } : null,
    comingUp: comingUp.map(view),
    offers: offers.flatMap((o) => {
      const e = events.find((x) => x.id === o.event_id);
      return e ? [{ ...offerSummary(o), eventId: e.id, artist: e.artist, city: e.city }] : [];
    }),
    moments, inboxUnread: unread,
  };
}
