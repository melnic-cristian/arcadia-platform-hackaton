import { NotFoundException } from '@nestjs/common';
import { demoNow, diffDays, lastDataDay, localDate } from '../core/clock';
import { db, Q } from '../core/db';
import { fan } from '../contracts';
import { usualAt } from '../management/metrics';

const TZ = 'Europe/Bucharest';
export const lei = (n: number): string => `${new Intl.NumberFormat('en-US').format(n)} lei`;
export type TierName = 'Gold' | 'Silver' | 'Fan';
export const tierOf = (points: number): TierName => (points >= 500 ? 'Gold' : points >= 200 ? 'Silver' : 'Fan');

export interface TicketType { key: string; label: string; capacity: number; price_lei: number; description?: string }
/** A show as the fan sees it, with what the order code needs on top. */
export interface EventRow extends fan.FanEvent {
  about: string; feeLei: number; capacity: number; ticketTypes: TicketType[]; soldByType: Record<string, number>;
}

export interface OfferRow {
  id: string; kind: fan.FanOfferSummary['kind']; title: string; detail: string; window_end: Date; discount_pct: number | null; ticket_type: string | null;
  event_id: string; per_fan_limit: number; total_cap: number | null; loyalty_bonus: number; campaign_id: string | null;
  redeemed_at: Date | null; redeemed_qty: number; used: number; open: boolean;
}

const OFFER_SQL = `
  select o.id, o.kind, o.title, o.detail, o.window_end, o.discount_pct, o.ticket_type, o.event_id, o.per_fan_limit, o.total_cap, o.loyalty_bonus, o.campaign_id,
         r.redeemed_at, r.redeemed_qty, (o.window_start <= now() and o.window_end > now()) as open,
         coalesce((select sum(s.qty) from sales_orders s where s.offer_id = o.id), 0)::int as used
  from offers o join offer_recipients r on r.offer_id = o.id and r.user_id = $1::uuid`;

/** Offers the fan can still use: window open, not claimed, cap not reached. */
export async function activeOffers(userId: string, q: Q = db): Promise<OfferRow[]> {
  const rows = await q.query<OfferRow>(`${OFFER_SQL} where o.window_start <= now() and o.window_end > now() and r.redeemed_at is null order by o.window_end`, [userId]);
  return rows.filter((o) => o.total_cap == null || o.used < o.total_cap);
}
export async function loadOffer(userId: string, offerId: string, q: Q = db, lock = false): Promise<OfferRow | null> {
  return q.one<OfferRow>(`${OFFER_SQL} where o.id = $2::uuid${lock ? ' for update of o, r' : ''}`, [userId, offerId]);
}
export function offerSummary(o: OfferRow): fan.FanOfferSummary {
  return { id: o.id, kind: o.kind, title: o.title, detail: o.detail, endsAt: o.window_end.toISOString(), discountPct: o.discount_pct, ticketType: o.ticket_type };
}

const part = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);

export async function loadEvents(
  userId: string,
  opts: { ids?: string[]; artistId?: string; city?: string; upcomingOnly?: boolean; pastOnly?: boolean } = {},
  q: Q = db,
): Promise<EventRow[]> {
  const [rows, sold, offers] = await Promise.all([
    q.query(
      `select e.id, e.artist_id, a.name as artist, e.title, e.venue, e.city, e.starts_at, e.doors, e.about, e.price_lei, e.fee_lei, e.capacity, e.ticket_types,
              e.usual_pace_curve, e.presale, e.sale_status,
              coalesce((select sum(o.qty) from sales_orders o where o.event_id = e.id), 0)::int as sold,
              exists (select 1 from follows f where f.user_id = $1::uuid and f.artist_id = e.artist_id) as following,
              (select count(*) from tickets t where t.user_id = $1::uuid and t.event_id = e.id and t.status = 'valid')::int as owned
       from events e join artists a on a.id = e.artist_id
       where e.deleted_at is null and e.sale_status in ('on_sale', 'sold_out') and a.fan_page_enabled
         and ($2::uuid[] is null or e.id = any($2::uuid[])) and ($3::uuid is null or e.artist_id = $3::uuid) and ($4::text is null or e.city = $4::text)
         and ($5::boolean is not true or e.starts_at >= $7::timestamptz) and ($6::boolean is not true or e.starts_at < $7::timestamptz)
       order by e.starts_at`,
      [userId, opts.ids ?? null, opts.artistId ?? null, opts.city ?? null, opts.upcomingOnly ?? false, opts.pastOnly ?? false, demoNow().toISOString()],
    ),
    // Seats count every order, also simulated ones not shown yet: a seat is never sold twice.
    q.query<{ event_id: string; ticket_type: string; sold: number }>(`select event_id, ticket_type, sum(qty)::int as sold from orders group by 1, 2`),
    activeOffers(userId, q),
  ]);
  return rows.map((e): EventRow => {
    const types = e.ticket_types as TicketType[];
    const soldByType = Object.fromEntries(sold.filter((s) => s.event_id === e.id).map((s) => [s.ticket_type, s.sold]));
    const seatsLeft = types.reduce((n, t) => n + Math.max(0, t.capacity - (soldByType[t.key] ?? 0)), 0);
    const soldPct = e.capacity ? (100 * e.sold) / e.capacity : 0;
    const usual = usualAt(e.usual_pace_curve, diffDays(localDate(e.starts_at), lastDataDay()));
    const pace = usual ? soldPct / usual : null;
    const offer = offers.find((o) => o.event_id === e.id);
    const d: Date = e.starts_at;
    return {
      id: e.id, artistId: e.artist_id, artist: e.artist, title: e.title, venue: e.venue, city: e.city, startsAt: d.toISOString(),
      weekday: part(d, { weekday: 'short' }), day: part(d, { day: 'numeric' }), month: part(d, { month: 'short' }), monthLong: part(d, { month: 'long' }),
      doors: e.doors, priceLei: e.price_lei, priceLabel: types.length > 1 ? `from ${lei(e.price_lei)}` : lei(e.price_lei),
      soldOut: e.sale_status === 'sold_out' || seatsLeft <= 0, sellingFast: soldPct >= 85 || (pace != null && pace >= 1.1),
      presale: e.presale, following: e.following, owned: e.owned, offer: offer ? offerSummary(offer) : null,
      about: e.about, feeLei: e.fee_lei, capacity: e.capacity, ticketTypes: types, soldByType,
    };
  });
}

export async function loadEvent(userId: string, id: string, q: Q = db): Promise<EventRow> {
  const [e] = await loadEvents(userId, { ids: [id] }, q);
  if (!e) throw new NotFoundException('Show not found');
  return e;
}

/** Drops the order-only fields. */
export function view(e: EventRow): fan.FanEvent {
  const { about: _a, feeLei: _f, capacity: _c, ticketTypes: _t, soldByType: _s, ...rest } = e;
  return rest;
}
export const typeLeft = (e: EventRow, key: string): number => {
  const t = e.ticketTypes.find((x) => x.key === key);
  return t ? Math.max(0, t.capacity - (e.soldByType[key] ?? 0)) : 0;
};
export const typeViews = (e: EventRow) =>
  e.ticketTypes.map((t) => ({ key: t.key, label: t.label, description: t.description ?? '', priceLei: t.price_lei, priceLabel: lei(t.price_lei), soldOut: typeLeft(e, t.key) <= 0 }));

export async function addons(q: Q = db): Promise<fan.Addon[]> {
  const rows = await q.query(`select id, title, detail, price_lei, featured from addons order by sort_order, id`);
  return rows.map((a) => ({ id: a.id, title: a.title, detail: a.detail, priceLei: a.price_lei, priceLabel: lei(a.price_lei), featured: a.featured }));
}

export async function eventsList(userId: string, query: fan.EventsQuery): Promise<fan.FanEvents> {
  const all = await loadEvents(userId, { upcomingOnly: true, artistId: query.artistId });
  const cities = [...new Set(all.map((e) => e.city))].sort((a, b) => a.localeCompare(b, 'ro'));
  const events = all.filter((e) => (!query.city || e.city === query.city) && (query.scope !== 'mine' || e.owned > 0));
  return { cities, events: events.map(view) };
}

export async function eventDetail(userId: string, id: string): Promise<fan.FanEventDetail> {
  const e = await loadEvent(userId, id);
  return { ...view(e), about: e.about, feeLei: e.feeLei, ticketTypes: typeViews(e), addons: await addons() };
}
