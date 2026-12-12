import { diffDays, lastDataDay, localDate } from '../core/clock';
import { db, Q } from '../core/db';
import { management } from '../contracts';
import { TZ } from './filters';

export type EventMetrics = management.EventMetrics;

export interface TicketType { key: string; label: string; capacity: number; price_lei: number; description?: string }
export interface EventRow extends EventMetrics {
  ticketTypes: TicketType[];
  usualCurve: [number, number][];
  salesOpenAt: string;
  feeLei: number;
  saleStatus: string;
}

/** Usual % of capacity sold at a number of days before the show (linear between curve points). */
export function usualAt(curve: [number, number][], daysOut: number): number | null {
  if (!curve?.length) return null;
  const pts = [...curve].sort((a, b) => b[0] - a[0]);
  if (daysOut >= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [d0, p0] = pts[i];
    const [d1, p1] = pts[i + 1];
    if (daysOut <= d0 && daysOut >= d1) return d0 === d1 ? p1 : p0 + ((p1 - p0) * (d0 - daysOut)) / (d0 - d1);
  }
  return pts[pts.length - 1][1];
}

export function statusOf(daysOut: number, soldPct: number, pace: number | null): EventMetrics['status'] {
  if (daysOut < 0) return 'past';
  if (soldPct >= 98) return 'sold_out';
  if (pace == null || pace >= 0.85) return 'on_track';
  return pace >= 0.55 ? 'behind' : 'at_risk';
}

/** "If nothing changes": sold% + (100 − usual%) × (1 + min(1, pace)) ÷ 2, capped at 100. */
export function forecastPct(soldPct: number, usualPct: number | null, pace: number | null): number | null {
  if (usualPct == null || pace == null) return null;
  return Math.min(100, Math.round((soldPct + ((100 - usualPct) * (1 + Math.min(1, pace))) / 2) * 10) / 10);
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function buildMetrics(r: {
  id: string; artist_id: string; artist: string; title: string | null; city: string; venue: string; starts_at: Date; capacity: number;
  sold: number; revenue: number; ticket_types: TicketType[]; usual_pace_curve: [number, number][]; sales_open_at: Date; fee_lei: number; sale_status: string;
}): EventRow {
  const date = localDate(r.starts_at);
  const daysOut = diffDays(date, lastDataDay());
  const soldPct = r.capacity ? round1((r.sold / r.capacity) * 100) : 0;
  const usual = usualAt(r.usual_pace_curve, daysOut);
  const usualPct = usual == null ? null : round1(usual);
  const pace = usual != null && usual > 0 && r.capacity ? Math.round((r.sold / r.capacity / (usual / 100)) * 1000) / 1000 : null;
  const p = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(r.starts_at);
  return {
    id: r.id, artistId: r.artist_id, artist: r.artist, title: r.title, city: r.city, venue: r.venue, startsAt: r.starts_at.toISOString(),
    day: p({ day: 'numeric' }), month: p({ month: 'short' }).toUpperCase(), capacity: r.capacity, sold: r.sold, revenueLei: r.revenue, soldPct,
    daysOut, weeksOut: Math.max(0, Math.ceil(daysOut / 7)), usualPct, pace, status: statusOf(daysOut, soldPct, pace),
    ticketTypes: r.ticket_types ?? [], usualCurve: r.usual_pace_curve ?? [], salesOpenAt: r.sales_open_at.toISOString(), feeLei: r.fee_lei, saleStatus: r.sale_status,
  };
}

/** Public shape: drops the internal fields. */
export function toMetrics(e: EventRow): EventMetrics {
  const { ticketTypes: _t, usualCurve: _u, salesOpenAt: _s, feeLei: _f, saleStatus: _st, ...rest } = e;
  return rest;
}

/** Metrics for ticketed events: sold and ticket income to date, including campaign orders already revealed. */
export async function loadEvents(opts: { ids?: string[] | null; artistIds?: string[] | null; upcomingOnly?: boolean } = {}, q: Q = db): Promise<EventRow[]> {
  const rows = await q.query(
    `select e.id, e.artist_id, a.name as artist, e.title, e.city, e.venue, e.starts_at, e.capacity, e.ticket_types, e.usual_pace_curve,
            e.sales_open_at, e.fee_lei, e.sale_status,
            coalesce(s.sold, 0)::int as sold, coalesce(s.revenue, 0)::int as revenue
     from events e join artists a on a.id = e.artist_id
     left join (select event_id, sum(qty) as sold, sum(qty * unit_price_lei) as revenue from sales_orders group by 1) s on s.event_id = e.id
     where e.deleted_at is null and e.sale_status in ('on_sale', 'sold_out')
       and ($1::uuid[] is null or e.id = any($1)) and ($2::uuid[] is null or e.artist_id = any($2))
     order by e.starts_at`,
    [opts.ids ?? null, opts.artistIds ?? null],
  );
  const out = rows.map(buildMetrics);
  return opts.upcomingOnly ? out.filter((e) => e.daysOut >= 0) : out;
}

export async function loadEvent(id: string, q: Q = db): Promise<EventRow | null> {
  return (await loadEvents({ ids: [id] }, q))[0] ?? null;
}

/** Seats left per ticket type and in total (all orders, including campaign orders not revealed yet). */
export async function seatsLeft(e: EventRow, q: Q = db): Promise<{ total: number; byType: Record<string, number> }> {
  const rows = await q.query<{ ticket_type: string; sold: number }>(`select ticket_type, sum(qty)::int as sold from orders where event_id = $1 group by 1`, [e.id]);
  const sold = Object.fromEntries(rows.map((r) => [r.ticket_type, r.sold]));
  const byType: Record<string, number> = {};
  let total = 0;
  for (const t of e.ticketTypes) {
    byType[t.key] = Math.max(0, t.capacity - (sold[t.key] ?? 0));
    total += byType[t.key];
  }
  return { total, byType };
}
