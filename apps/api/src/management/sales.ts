import { NotFoundException } from '@nestjs/common';
import { addDays, demoNow, demoToday, diffDays, lastDataDay, localDate } from '../core/clock';
import { db } from '../core/db';
import { management } from '../contracts';
import { behind, computeAlerts, filterAlerts, last7, usual7 } from './alerts';
import { delta, DEMO_DATA, echo, fmt, inRange, pct, Range, TZ, upper } from './filters';
import { forecastPct, loadEvent, loadEvents, toMetrics, usualAt } from './metrics';
import { newsItems } from './news';

export async function filterOptions(): Promise<management.FilterOptions> {
  const artists = await db.query(`select id, name, slug, status from artists order by (status = 'roster') desc, name`);
  const events = await loadEvents();
  return {
    now: demoNow().toISOString(), demoData: DEMO_DATA, artists,
    events: events.filter((e) => e.daysOut >= 0).map((e) => ({ id: e.id, label: `${e.artist} · ${e.city}`, artistId: e.artistId, city: e.city, venue: e.venue, startsAt: e.startsAt, salesOpenAt: e.salesOpenAt })),
  };
}

async function salesTotals(r: Range, from: string, to: string | null) {
  const row = await db.one<{ revenue: number; tickets: number; addons: number }>(
    `select coalesce(sum(o.qty * o.unit_price_lei), 0)::int as revenue, coalesce(sum(o.qty), 0)::int as tickets,
            coalesce((select sum(oa.price_lei) from order_addons oa join sales_orders o2 on o2.id = oa.order_id join events e2 on e2.id = o2.event_id
                      where ${inRange('o2.created_at', 1, 2)} and ($3::uuid[] is null or e2.artist_id = any($3)) and ($4::uuid[] is null or e2.id = any($4))), 0)::int as addons
     from sales_orders o join events e on e.id = o.event_id
     where ${inRange('o.created_at', 1, 2)} and ($3::uuid[] is null or e.artist_id = any($3)) and ($4::uuid[] is null or e.id = any($4))`,
    [from, upper(to), r.artistIds, r.eventIds],
  );
  return row!;
}

export async function overviewSales(r: Range): Promise<management.OverviewSales> {
  const [cur, prev, events, alerts] = await Promise.all([
    salesTotals(r, r.from, r.to),
    r.prevFrom ? salesTotals(r, r.prevFrom, r.prevTo) : null,
    loadEvents({ ids: r.eventIds, artistIds: r.artistIds, upcomingOnly: true }),
    computeAlerts(),
  ]);

  // Average sell-through of upcoming shows now, and what it was at the start of the period.
  const sellNow = events.length ? events.reduce((s, e) => s + e.soldPct, 0) / events.length : 0;
  const before = await db.query<{ event_id: string; sold: number }>(
    `select event_id, sum(qty)::int as sold from sales_orders where created_at < ($1::date)::timestamp at time zone '${TZ}' group by 1`, [r.from]);
  const soldBefore = new Map(before.map((b) => [b.event_id, b.sold]));
  const sellBefore = events.length ? events.reduce((s, e) => s + ((soldBefore.get(e.id) ?? 0) / e.capacity) * 100, 0) / events.length : 0;
  const late = behind(events);

  // Ticket income per bucket, current period against the previous one.
  const days = diffDays(r.to, r.from) + 1;
  const bucket = days <= 1 ? 0 : days <= 31 ? 1 : days <= 120 ? 7 : 30;
  const series: { label: string; current: number | null; previous: number | null }[] = [];
  if (bucket === 0) {
    const rows = await db.query<{ h: number; revenue: number }>(
      `select (extract(hour from o.created_at at time zone '${TZ}')::int / 3) as h, sum(o.qty * o.unit_price_lei)::int as revenue
       from sales_orders o join events e on e.id = o.event_id
       where ${inRange('o.created_at', 1, 2)} and ($3::uuid[] is null or e.artist_id = any($3)) and ($4::uuid[] is null or e.id = any($4)) group by 1`,
      [r.from, upper(r.to), r.artistIds, r.eventIds],
    );
    for (let h = 0; h < 8; h++) series.push({ label: `${String(h * 3).padStart(2, '0')}:00`, current: rows.find((x) => x.h === h)?.revenue ?? 0, previous: null });
  } else {
    const daily = async (from: string, to: string | null) =>
      new Map(
        (await db.query<{ d: string; revenue: number }>(
          `select to_char(o.created_at at time zone '${TZ}', 'YYYY-MM-DD') as d, sum(o.qty * o.unit_price_lei)::int as revenue
           from sales_orders o join events e on e.id = o.event_id
           where ${inRange('o.created_at', 1, 2)} and ($3::uuid[] is null or e.artist_id = any($3)) and ($4::uuid[] is null or e.id = any($4)) group by 1`,
          [from, upper(to), r.artistIds, r.eventIds],
        )).map((x) => [x.d, x.revenue]),
      );
    const curDaily = await daily(r.from, r.to);
    const prevDaily = r.prevFrom ? await daily(r.prevFrom, r.prevTo) : null;
    const today = demoToday();
    for (let i = 0; i < days; i += bucket) {
      let c = 0;
      let p = 0;
      for (let j = i; j < Math.min(i + bucket, days); j++) {
        const d = addDays(r.from, j);
        // anything dated after today (revealed campaign orders) lands on today
        c += curDaily.get(d) ?? 0;
        if (d === today) for (const [k, v] of curDaily) if (k > today) c += v;
        if (prevDaily && r.prevFrom) p += prevDaily.get(addDays(r.prevFrom, j)) ?? 0;
      }
      series.push({ label: fmt.dayMonth(addDays(r.from, i)), current: c, previous: prevDaily ? p : null });
    }
  }

  const news = (await newsItems({ artistIds: r.artistIds, sinceDays: 7 })).filter((n) => n.category === 'risk' || n.category === 'promo').slice(0, 3);
  const scopedAlerts = alerts.filter((a) => (!r.artistIds || (a.artistId && r.artistIds.includes(a.artistId))) && (!r.eventIds || !a.eventId || r.eventIds.includes(a.eventId)));
  return {
    demoData: DEMO_DATA, filters: echo(r), footnote: 'Ticket income only · other revenue not tracked here',
    kpis: {
      ticketRevenue: delta(cur.revenue, prev?.revenue ?? null), ticketsSold: delta(cur.tickets, prev?.tickets ?? null),
      avgSellThrough: { value: Math.round(sellNow * 10) / 10, deltaPts: Math.round((sellNow - sellBefore) * 10) / 10 },
      addonRevenue: delta(cur.addons, prev?.addons ?? null),
      showsBehindPace: { value: late.length, cities: late.map((e) => e.city) },
    },
    revenueChart: { series, note: r.prevLabel ? `Ticket income, ${r.label.toLowerCase()} ${r.prevLabel}` : `Ticket income, ${r.label.toLowerCase()}` },
    upcoming: events.map(toMetrics), needsAction: scopedAlerts, news,
  };
}

export async function eventsList(r: Range): Promise<management.EventMetrics[]> {
  return (await loadEvents({ ids: r.eventIds, artistIds: r.artistIds })).map(toMetrics);
}

export async function eventAnalytics(id: string): Promise<management.EventAnalytics> {
  const e = await loadEvent(id);
  if (!e) throw new NotFoundException('Event not found');
  const showDate = localDate(new Date(e.startsAt));
  const [sold7, rev7, types, addons, buyers, cities, daily, alerts] = await Promise.all([
    last7(e.id),
    db.one<{ n: number }>(`select coalesce(sum(qty * unit_price_lei), 0)::int as n from sales_orders where event_id = $1 and created_at >= (($2::date - 6)::timestamp at time zone '${TZ}')`, [e.id, lastDataDay()]),
    db.query<{ ticket_type: string; sold: number }>(`select ticket_type, sum(qty)::int as sold from sales_orders where event_id = $1 group by 1`, [e.id]),
    db.one<{ orders: number; with_addon: number; revenue: number }>(
      `select count(*)::int as orders, count(*) filter (where exists (select 1 from order_addons oa where oa.order_id = o.id))::int as with_addon,
              coalesce((select sum(oa.price_lei) from order_addons oa join sales_orders o2 on o2.id = oa.order_id where o2.event_id = $1), 0)::int as revenue
       from sales_orders o where o.event_id = $1 and o.channel = 'fan_app'`, [e.id]),
    // Tier is matched by buyer e-mail → Fan app account. We never know where buyers live.
    db.query<{ tier: string | null; buyers: number }>(
      `select case when u.id is null then null else tier_of(u.loyalty_points) end as tier, count(distinct coalesce(u.id::text, lower(o.buyer_email), o.id::text))::int as buyers
       from sales_orders o left join users u on u.id = o.user_id or (o.user_id is null and lower(u.email) = lower(o.buyer_email))
       where o.event_id = $1 group by 1`, [e.id]),
    db.query<{ city: string; share_pct: number; listeners: number; rank: number }>(
      `select city, share_pct, listeners, rank from analytics_artist_cities where artist_id = $1 and channel = 'spotify' order by rank limit 7`, [e.artistId]),
    db.query<{ d: string; qty: number }>(
      `select to_char(created_at at time zone '${TZ}', 'YYYY-MM-DD') as d, sum(qty)::int as qty from sales_orders where event_id = $1 group by 1 order by 1`, [e.id]),
    computeAlerts(),
  ]);

  const fc = forecastPct(e.soldPct, e.usualPct, e.pace);
  const soldBy = Object.fromEntries(types.map((t) => [t.ticket_type, t.sold]));

  // Pace chart: % of capacity by days before the show. Actual to today, usual for the whole run, forecast from today.
  const openDate = localDate(new Date(e.salesOpenAt));
  const first = Math.max(diffDays(showDate, openDate), e.usualCurve.reduce((m, p) => Math.max(m, p[0]), 0), e.daysOut);
  const step = Math.max(1, Math.ceil(first / 80));
  const cum = new Map<string, number>();
  let run = 0;
  for (const d of daily) {
    run += d.qty;
    cum.set(d.d, run);
  }
  const soldOn = (date: string) => {
    let last = 0;
    for (const [d, v] of cum) {
      if (d <= date) last = v;
      else break;
    }
    return last;
  };
  const marks = new Set<number>([e.daysOut, 0]);
  for (let d = first; d >= 0; d -= step) marks.add(d);
  const points = [...marks].filter((d) => d >= 0).sort((a, b) => b - a).map((daysOut) => {
    const date = addDays(showDate, -daysOut);
    const isPast = daysOut > e.daysOut;
    const usual = usualAt(e.usualCurve, daysOut);
    let forecast: number | null = null;
    if (fc != null && daysOut <= e.daysOut && e.daysOut > 0) forecast = Math.round((e.soldPct + ((fc - e.soldPct) * (e.daysOut - daysOut)) / e.daysOut) * 10) / 10;
    return {
      daysOut, date,
      actual: isPast ? pct(soldOn(date), e.capacity) : daysOut === e.daysOut ? e.soldPct : null,
      usual: usual == null ? null : Math.round(usual * 10) / 10, forecast,
    };
  });

  const matched = buyers.filter((b) => b.tier).reduce((s, b) => s + b.buyers, 0);
  const notInFanApp = buyers.find((b) => !b.tier)?.buyers ?? 0;
  const eventCity = (c: string) => c === e.city || c.startsWith(e.city + '-') || e.city.startsWith(c);
  return {
    demoData: DEMO_DATA, event: toMetrics(e),
    subtitle: `${e.venue} · ${fmt.dayLong(e.startsAt)} · ${e.daysOut >= 0 ? `${e.weeksOut} ${e.weeksOut === 1 ? 'week' : 'weeks'} out` : 'past'} · capacity ${fmt.n(e.capacity)}`,
    kpis: {
      sold: { value: e.sold, pctOfCapacity: e.soldPct },
      revenue: { value: e.revenueLei, last7: rev7?.n ?? 0 },
      pace: { pct: e.pace == null ? null : Math.round(e.pace * 100), deltaPts: e.usualPct == null ? null : Math.round((e.soldPct - e.usualPct) * 10) / 10, usualPct: e.usualPct },
      forecast: { pct: fc, tickets: fc == null ? null : Math.round((fc / 100) * e.capacity) },
      addonAttach: { pct: addons && addons.orders ? pct(addons.with_addon, addons.orders) : null, revenue: addons?.revenue ?? 0 },
    },
    last7: { tickets: sold7, usual: usual7(e) },
    paceChart: { points, note: fc == null ? null : 'Forecast: if nothing changes' },
    ticketTypes: e.ticketTypes.map((t) => ({ key: t.key, label: t.label, priceLei: t.price_lei, capacity: t.capacity, sold: soldBy[t.key] ?? 0, pct: pct(soldBy[t.key] ?? 0, t.capacity) })),
    buyersByTier: {
      tiers: (['Gold', 'Silver', 'Fan'] as const).map((tier) => {
        const n = buyers.find((b) => b.tier === tier)?.buyers ?? 0;
        return { tier, buyers: n, pct: pct(n, matched + notInFanApp) };
      }),
      matched, notInFanApp, total: matched + notInFanApp,
    },
    streamingCities: {
      source: 'Spotify + Apple Music listeners, last 28 days. Ticket buyer location is not tracked.',
      cities: cities.map((c) => ({ city: c.city, sharePct: Number(c.share_pct), listeners: c.listeners, rank: c.rank, isEventCity: eventCity(c.city) })),
    },
    alerts: filterAlerts(alerts, { eventId: e.id }),
  };
}
