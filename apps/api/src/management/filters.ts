import { BadRequestException } from '@nestjs/common';
import { addDays, demoToday, diffDays, lastDataDay } from '../core/clock';
import { db } from '../core/db';
import { management } from '../contracts';

export const DEMO_DATA = true;
export const TZ = 'Europe/Bucharest';

export interface Range {
  period: NonNullable<management.FiltersQuery['period']>;
  label: string;
  prevLabel: string | null;
  from: string;
  to: string;
  prevFrom: string | null;
  prevTo: string | null;
  /** null = all */
  artistIds: string[] | null;
  eventIds: string[] | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function ids(raw: string | undefined, name: string): string[] | null {
  if (!raw) return null;
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
  if (list.some((s) => !UUID.test(s))) throw new BadRequestException(`${name}: not a list of ids`);
  return list.length ? list : null;
}

/** Turns the global filter query params into concrete dates. "Today" is the demo clock. */
export async function resolveFilters(q: management.FiltersQuery): Promise<Range> {
  const today = demoToday();
  const period = q.period ?? 'month';
  const artistIds = ids(q.artists, 'artists');
  const eventIds = ids(q.events, 'events');
  const back = (n: number, label: string, prevLabel: string): Pick<Range, 'label' | 'prevLabel' | 'from' | 'to' | 'prevFrom' | 'prevTo'> => ({
    label, prevLabel, from: addDays(today, -n), to: today, prevFrom: addDays(today, -2 * n), prevTo: addDays(today, -n - 1),
  });
  let r: ReturnType<typeof back>;
  switch (period) {
    case 'today':
      r = { label: 'Today', prevLabel: 'vs yesterday', from: today, to: today, prevFrom: addDays(today, -1), prevTo: addDays(today, -1) };
      break;
    case 'week': r = back(7, 'Last 7 days', 'vs the 7 days before'); break;
    case 'month': r = back(30, 'Last 30 days', 'vs the 30 days before'); break;
    case '28d': r = back(28, 'Last 28 days', 'vs the 28 days before'); break;
    case '90d': r = back(90, 'Last 90 days', 'vs the 90 days before'); break;
    case 'quarter': {
      const [y, m] = today.split('-').map(Number);
      const qm = Math.floor((m - 1) / 3) * 3 + 1;
      const from = `${y}-${String(qm).padStart(2, '0')}-01`;
      const pm = qm - 3 < 1 ? qm + 9 : qm - 3;
      const prevFrom = `${qm - 3 < 1 ? y - 1 : y}-${String(pm).padStart(2, '0')}-01`;
      r = { label: 'This quarter', prevLabel: 'vs the same days last quarter', from, to: today, prevFrom, prevTo: addDays(prevFrom, diffDays(today, from)) };
      break;
    }
    case 'custom': {
      if (!q.from || !q.to) throw new BadRequestException('from and to are required for a custom period');
      if (q.from > q.to) throw new BadRequestException('from must be before to');
      const n = diffDays(q.to, q.from) + 1;
      r = { label: `${q.from} to ${q.to}`, prevLabel: `vs the ${n} days before`, from: q.from, to: q.to, prevFrom: addDays(q.from, -n), prevTo: addDays(q.from, -1) };
      break;
    }
    case 'sales_window': {
      const row = await db.one<{ d: string | null }>(
        `select to_char(min(sales_open_at) at time zone '${TZ}', 'YYYY-MM-DD') as d from events
         where deleted_at is null and ($1::uuid[] is null or id = any($1)) and ($2::uuid[] is null or artist_id = any($2))
           and ($1::uuid[] is not null or starts_at >= $3::date)`,
        [eventIds, artistIds, lastDataDay()],
      );
      r = { label: 'Since sales opened', prevLabel: null, from: row?.d ?? addDays(today, -90), to: today, prevFrom: null, prevTo: null };
      break;
    }
  }
  return { period, ...r, artistIds, eventIds };
}

export function echo(r: Range) {
  return { period: r.period, label: r.label, prevLabel: r.prevLabel, from: r.from, to: r.to };
}

/**
 * SQL condition for a timestamp column inside [from, to] (local days). When the range reaches
 * today it has no upper bound, so live orders and revealed campaign orders are always counted.
 */
export function inRange(col: string, fromParam: number, toParam: number): string {
  return `${col} >= ($${fromParam}::date)::timestamp at time zone '${TZ}' and ($${toParam}::date is null or ${col} < ($${toParam}::date + 1)::timestamp at time zone '${TZ}')`;
}
export function upper(to: string | null): string | null {
  return to == null || to >= demoToday() ? null : to;
}

export function pct(a: number, b: number, digits = 1): number {
  if (!b) return 0;
  const f = Math.pow(10, digits);
  return Math.round((a / b) * 100 * f) / f;
}
export function changePct(current: number, previous: number | null | undefined): number | null {
  if (previous == null || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
export function delta(value: number, previous: number | null) {
  return { value, previous, deltaPct: changePct(value, previous) };
}

const grouped = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** Numbers as they are written in facts given to the model and in fallback text. */
export const fmt = {
  n: grouped,
  k(n: number): string {
    const a = Math.abs(n);
    const trim = (v: number, d: number) => v.toFixed(d).replace(/\.?0+$/, '');
    if (a >= 1_000_000) return trim(n / 1_000_000, 2) + 'M';
    if (a >= 100_000) return Math.round(n / 1000) + 'K';
    if (a >= 1000) return trim(n / 1000, 1) + 'K';
    return grouped(n);
  },
  signed(n: number, digits = 0): string {
    const v = Math.abs(n).toFixed(digits).replace(/\.0+$/, '');
    return `${n > 0 ? '+' : n < 0 ? '−' : ''}${v}%`;
  },
  dayLong(iso: string | Date): string {
    const d = iso instanceof Date ? iso : new Date(iso);
    const p = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);
    return `${p({ weekday: 'short' })} ${p({ day: 'numeric' })} ${p({ month: 'long' })}`;
  },
  dayMonth(iso: string | Date): string {
    const d = iso instanceof Date ? iso : new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso);
    const p = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);
    return `${p({ day: 'numeric' })} ${p({ month: 'short' })}`;
  },
};
