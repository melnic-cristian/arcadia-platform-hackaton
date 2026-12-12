import { NotFoundException } from '@nestjs/common';
import { addDays, demoNow, demoToday, diffDays, localDate } from '../core/clock';
import { db } from '../core/db';
import { artist } from '../contracts';
import { TZ } from '../management/filters';
import { loadEvents, toMetrics } from '../management/metrics';

const LABEL: Record<string, string> = { on_track: 'On track', behind: 'Behind', not_on_sale: 'Draft (not on sale)', festival: 'Festival', sold_out: 'Sold out', past: 'Past' };
const FOOTER = 'Times and contacts come from your manager. Ask them if something looks wrong.';
const f = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);
export const dateLabel = (d: Date): string => `${f(d, { weekday: 'short' })} ${f(d, { day: 'numeric' })} ${f(d, { month: 'short' })}`;

interface Row { id: string; event_id: string | null; kind: string; status: string; title: string; venue: string | null; city: string | null; starts_at: Date; on_sale_at: Date | null; set_time: string | null; day_plan: any[]; contacts: any[]; riders: any[] }

async function rows(artistId: string, where: string, params: unknown[]): Promise<Row[]> {
  return db.query<Row>(
    `select id, event_id, kind, status, title, venue, city, starts_at, on_sale_at, set_time, day_plan, contacts, riders
     from artist_schedule where artist_id = $1 and status <> 'cancelled' and ${where} order by starts_at`, [artistId, ...params]);
}

/** Sold % and pace come from the same event metrics Management uses. Only the percentage leaves this function. */
async function view(list: Row[]): Promise<artist.ShowDetail[]> {
  const ids = list.map((r) => r.event_id).filter((x): x is string => Boolean(x));
  const events = ids.length ? (await loadEvents({ ids })).map(toMetrics) : [];
  const now = demoNow();
  return list.map((r) => {
    const e = events.find((x) => x.id === r.event_id);
    // A show put on sale during the demo carries the real clock, which runs ahead of the frozen one.
    const onSale = Boolean(e) && r.status !== 'draft' && (!r.on_sale_at || r.on_sale_at <= now || r.on_sale_at <= new Date());
    const status: artist.ScheduleItem['status'] =
      r.starts_at < now ? 'past'
        : r.kind === 'festival' ? 'festival'
          : !onSale ? 'not_on_sale'
            : e!.soldPct >= 100 ? 'sold_out'
              : e!.status === 'behind' || e!.status === 'at_risk' ? 'behind' : 'on_track';
    return {
      id: r.id, kind: r.kind, title: r.title, venue: r.venue, city: r.city, startsAt: r.starts_at.toISOString(), dateLabel: dateLabel(r.starts_at),
      setTime: r.set_time, status, statusLabel: LABEL[status], soldPct: onSale ? Math.round(e!.soldPct) : null, capacity: e?.capacity ?? null,
      onSaleAt: r.on_sale_at?.toISOString() ?? null,
      dayPlan: (r.day_plan ?? []).map((d) => ({ time: String(d.time ?? ''), title: String(d.title ?? ''), detail: d.detail ?? null })),
      contacts: (r.contacts ?? []).map((c) => ({ role: String(c.role ?? ''), name: String(c.name ?? ''), phone: c.phone ?? null })),
      riders: (r.riders ?? []).map((x) => ({ kind: String(x.kind ?? ''), status: String(x.status ?? ''), detail: x.detail ?? null })),
      footer: FOOTER,
    };
  });
}
const item = ({ dayPlan, contacts, riders, footer, ...rest }: artist.ShowDetail): artist.ScheduleItem => rest;

export async function calendar(artistId: string, q: artist.CalendarQuery): Promise<artist.Calendar> {
  const from = q.from ?? demoToday();
  const to = q.to ?? addDays(from, 365);
  const list = await view(await rows(artistId, `(starts_at at time zone '${TZ}')::date between $2::date and $3::date`, [from, to]));
  const months: artist.Calendar['months'] = [];
  for (const s of list) {
    const label = f(new Date(s.startsAt), { month: 'long', year: 'numeric' });
    const m = months.find((x) => x.label === label) ?? months[months.push({ label, items: [] }) - 1];
    m.items.push(item(s));
  }
  return { months };
}

export async function show(artistId: string, id: string): Promise<artist.ShowDetail> {
  const [s] = await view(await rows(artistId, `id = $2::uuid`, [id]));
  if (!s) throw new NotFoundException('Show not found');
  return s;
}

export async function upcoming(artistId: string, limit: number): Promise<{ next: (artist.ShowDetail & { inDays: number }) | null; items: artist.ScheduleItem[] }> {
  const list = await view((await rows(artistId, `starts_at >= $2::timestamptz`, [demoNow().toISOString()])).slice(0, limit + 1));
  const next = list[0] ? { ...list[0], inDays: diffDays(localDate(new Date(list[0].startsAt)), demoToday()) } : null;
  return { next, items: list.slice(0, limit).map(item) };
}
