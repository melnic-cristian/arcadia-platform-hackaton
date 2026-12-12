import { demoToday } from '../core/clock';
import { config } from '../core/config';
import { db, Q } from '../core/db';
import { management } from '../contracts';
import { phraseFacts } from './ai';
import { Alert, computeAlerts, filterAlerts } from './alerts';
import { audienceCount } from './audience';
import { fmt } from './filters';
import { EventRow, loadEvent, seatsLeft } from './metrics';
import { loadTemplates, TemplateRow } from './templates';

type TierName = 'Gold' | 'Silver' | 'Fan';
export interface Benchmark {
  n: number;
  /** open rate, 0–100 */
  openLow: number; openHigh: number; openAvg: number;
  /** conversion by tier, 0–100, one entry per past campaign */
  perCampaign: Record<TierName, number>[];
  convAvg: Record<TierName, number>;
  text: string | null;
}

const KIND: Record<string, string> = { bundle: 'bundle', early_access: 'early access', discount: 'discount', perk: 'perk' };

/** What this template's past sent campaigns did. Defaults (45% opens, 5% conversion) when there are none. */
export async function benchmarkFor(t: TemplateRow, q: Q = db): Promise<Benchmark> {
  const rows = await q.query<{ benchmark: { openRatePct: number; conversionByTier: Record<TierName, number> | null } }>(
    `select benchmark from campaigns where template_id = $1 and status = 'sent' and benchmark is not null order by sent_at`, [t.id]);
  const opens = rows.map((r) => r.benchmark.openRatePct);
  const per = rows.map((r) => r.benchmark.conversionByTier).filter((c): c is Record<TierName, number> => !!c);
  const avg = (xs: number[], d: number) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : d);
  const n = rows.length;
  const label = t.type === 'offer' ? `${KIND[t.offer?.kind ?? ''] ?? 'offer'} campaigns with similar audiences` : `"${t.name}" campaigns`;
  return {
    n,
    openLow: opens.length ? Math.min(...opens) : 38, openHigh: opens.length ? Math.max(...opens) : 52, openAvg: avg(opens, 45),
    perCampaign: per.length ? per : [{ Gold: 4, Silver: 4, Fan: 4 }, { Gold: 6, Silver: 6, Fan: 6 }],
    convAvg: { Gold: avg(per.map((p) => p.Gold), 5), Silver: avg(per.map((p) => p.Silver), 5), Fan: avg(per.map((p) => p.Fan), 5) },
    text: n ? `Based on ${n} past ${label}` : null,
  };
}

export interface Forecast { unit: 'tickets' | 'opens'; low: number; high: number; basis: string; ceiling: string | null }

/**
 * Offers: min/max past conversion × audience × 1.25 tickets per buyer, × 0.5 for fans not linked to
 * the artist, capped by seats left and the redemption cap. Pushes: past open-rate range × audience.
 */
export function forecastFor(
  t: { type: string; offer: management.OfferSpec | null }, bench: Benchmark,
  audience: { count: number; linked: number; byTier: { tier: TierName; count: number }[] }, seats: { total: number; byType: Record<string, number> } | null,
): Forecast {
  const basis = bench.text ?? 'Based on typical Fan app results; this template has no past campaigns yet';
  if (t.type !== 'offer' || !seats) {
    return { unit: 'opens', low: Math.round((bench.openLow / 100) * audience.count), high: Math.round((bench.openHigh / 100) * audience.count), basis, ceiling: null };
  }
  const linkedShare = audience.count ? audience.linked / audience.count : 1;
  const linkFactor = linkedShare + (1 - linkedShare) * 0.5;
  const tickets = bench.perCampaign.map((c) => audience.byTier.reduce((s, x) => s + (c[x.tier] / 100) * x.count, 0) * 1.25 * linkFactor);
  const seatCap = t.offer?.ticket_type && seats.byType[t.offer.ticket_type] != null ? seats.byType[t.offer.ticket_type] : seats.total;
  const cap = Math.min(seatCap, t.offer?.total_cap ?? Infinity);
  const low = Math.round(Math.min(...tickets));
  const high = Math.round(Math.max(...tickets));
  const capped = high > cap;
  return {
    unit: 'tickets', low: Math.min(low, cap), high: Math.min(high, cap), basis,
    ceiling: capped ? (cap === seatCap ? `Capped at ${fmt.n(cap)} by seats left` : `Capped at ${fmt.n(cap)} by the redemption cap`) : null,
  };
}

function confidence(n: number): 'high' | 'medium' | 'low' {
  return n >= 5 ? 'high' : n >= 2 ? 'medium' : 'low';
}

export async function first28(releaseId: string): Promise<{ title: string; plays: number; prevTitle: string | null; prevPlays: number | null; days: number } | null> {
  const r = await db.one<{ title: string; plays: number; prev_title: string | null; prev_plays: number | null; days: number }>(
    `select r.title, least(28, $2::date - r.released_on) as days,
            (select coalesce(sum(d.plays), 0)::int from analytics_track_daily d where d.track_id = r.lead_track_id and d.date < r.released_on + 28) as plays,
            p.title as prev_title,
            (select sum(d.plays)::int from analytics_track_daily d where d.track_id = p.lead_track_id and d.date < p.released_on + least(28, $2::date - r.released_on)) as prev_plays
     from releases r left join releases p on p.id = r.previous_release_id where r.id = $1`,
    [releaseId, demoToday()],
  );
  return r ? { title: r.title, plays: r.plays, prevTitle: r.prev_title, prevPlays: r.prev_plays, days: r.days } : null;
}

/** The facts behind "What I see", computed here; the model only rewords them. */
export async function alertFacts(alert: Alert, event: EventRow | null): Promise<string[]> {
  const facts: string[] = [];
  if (alert.rule === 'pace_below' && event) {
    const m = alert.metrics as { last7: number; usual7: number | null; pacePct: number };
    facts.push(
      m.usual7 != null
        ? `${fmt.n(m.last7)} tickets sold in the last 7 days; the usual for this point is about ${fmt.n(m.usual7)}.`
        : `${fmt.n(m.last7)} tickets sold in the last 7 days.`,
    );
    const city = await db.one<{ rank: number; share_pct: number; listeners: number }>(
      `select rank, share_pct, listeners from analytics_artist_cities
       where artist_id = $1 and channel = 'spotify' and (city = $2 or city like $2 || '-%') limit 1`,
      [event.artistId, event.city],
    );
    if (city) {
      facts.push(`${event.city} is ${event.artist}'s #${city.rank} streaming city (${Math.round(city.share_pct)}% of Spotify listeners, about ${fmt.k(city.listeners)}), yet the show is ${Math.round(event.soldPct)}% sold.`);
    }
    const types = await db.query<{ ticket_type: string; sold: number }>(`select ticket_type, sum(qty)::int as sold from sales_orders where event_id = $1 group by 1`, [event.id]);
    const sold = Object.fromEntries(types.map((t) => [t.ticket_type, t.sold]));
    const slowest = event.ticketTypes.map((t) => ({ ...t, sold: sold[t.key] ?? 0, pct: t.capacity ? ((sold[t.key] ?? 0) / t.capacity) * 100 : 0 })).sort((a, b) => a.pct - b.pct)[0];
    if (slowest && event.ticketTypes.length > 1) {
      facts.push(`${slowest.label} is the slowest ticket type: ${fmt.n(slowest.sold)} of ${fmt.n(slowest.capacity)} sold (${Math.round(slowest.pct)}%).`);
    }
  } else if (alert.rule === 'release_no_push' && alert.releaseId) {
    const m = alert.metrics as { followers: number; artist: string; release: string };
    const r = await first28(alert.releaseId);
    if (r) {
      const change = r.prevPlays ? Math.round(((r.plays - r.prevPlays) / r.prevPlays) * 100) : null;
      facts.push(`"${r.title}" has ${fmt.k(r.plays)} plays in its first ${r.days} days${change != null && r.prevTitle ? `, ${fmt.signed(change)} vs "${r.prevTitle}" at the same point` : ''}.`);
    }
    facts.push(`${fmt.n(m.followers)} fans follow ${m.artist} in the Fan app; none were notified about this release.`);
    const last = await db.one<{ name: string; sent_at: Date; benchmark: { openRatePct: number } | null }>(
      `select name, sent_at, benchmark from campaigns where artist_id = $1 and type = 'push' and status = 'sent' and not is_test order by sent_at desc limit 1`, [alert.artistId]);
    if (last) facts.push(`The last push to ${m.artist} followers was "${last.name}" on ${fmt.dayMonth(last.sent_at)}${last.benchmark ? `, opened by ${last.benchmark.openRatePct}%` : ''}.`);
  } else if (alert.rule === 'news_flag' && alert.newsId) {
    const n = await db.one<{ overview: string[]; summary: string }>(`select overview, summary from news_analysis where news_id = $1`, [alert.newsId]);
    facts.push(...((n?.overview?.length ? n.overview : [n?.summary ?? alert.title]) as string[]).slice(0, 3));
  }
  return facts.slice(0, 3);
}

export async function suggestionFor(alert: Alert, t: TemplateRow, event: EventRow | null): Promise<management.DiscoSuggestion> {
  const scope = { artistId: alert.artistId, eventId: t.type === 'offer' ? event?.id ?? null : null, offerGuardDays: t.type === 'offer' ? t.guardrails.max_one_offer_per_days : null };
  const [aud, bench] = await Promise.all([audienceCount(t.audience, scope), benchmarkFor(t)]);
  const seats = t.type === 'offer' && event ? await seatsLeft(event) : null;
  const f = forecastFor(t, bench, aud, seats);
  let impact: string;
  if (f.unit === 'tickets' && event && event.usualPct && event.pace != null) {
    const mid = (f.low + f.high) / 2;
    const after = Math.round(((event.sold + mid) / event.capacity / (event.usualPct / 100)) * 100);
    impact = `Pace would move from ${Math.round(event.pace * 100)}% to about ${after}% of usual.`;
  } else if (f.unit === 'tickets') {
    impact = `About ${fmt.n(f.low)}–${fmt.n(f.high)} tickets.`;
  } else {
    impact = `About ${fmt.n(f.low)}–${fmt.n(f.high)} fans would open it.`;
  }
  const tiers = t.audience.tiers.length === 3 ? 'all tiers' : t.audience.tiers.join(' and ');
  return {
    templateId: t.id, templateName: t.name, type: t.type,
    title: t.type === 'offer' ? `${t.offer?.title ?? t.name}` : t.name,
    subtitle: `${fmt.n(aud.count)} fans · ${tiers}${t.type === 'offer' && event ? ` · for the ${event.city} show` : ''}`,
    audienceCount: aud.count, eventId: t.type === 'offer' ? event?.id ?? null : null, impact,
    forecast: { low: f.low, high: f.high, unit: f.unit }, benchmark: bench.text, confidence: confidence(bench.n),
  };
}

export async function discoPanel(f: { eventId?: string; artistId?: string; releaseId?: string; newsId?: string }): Promise<management.DiscoPanel> {
  const scoped = Boolean(f.eventId || f.artistId || f.releaseId || f.newsId);
  // Disco only appears where there is an alert a template can act on.
  const alerts = (scoped ? filterAlerts(await computeAlerts(), f) : []).filter((a) => a.templateIds.length);
  const templates = await loadTemplates({ enabledOnly: true });
  const items = await Promise.all(
    alerts.map(async (alert) => {
      const event = alert.eventId ? await loadEvent(alert.eventId) : null;
      const [facts, suggestions] = await Promise.all([
        alertFacts(alert, event),
        Promise.all(templates.filter((t) => alert.templateIds.includes(t.id)).map((t) => suggestionFor(alert, t, event))),
      ]);
      return { alert, whatISee: await phraseFacts(facts, { maxWords: 30 }), suggestions: suggestions.filter((s) => s.audienceCount > 0) };
    }),
  );
  const actions = await db.one<{ n: number }>(
    `select count(*)::int as n from campaigns where status = 'sent' and not is_test and drafted_by_ai and sent_at > now() - interval '30 days'`);
  const shown = items.filter((i) => i.suggestions.length);
  return {
    items: shown, suggestionCount: shown.reduce((s, i) => s + i.suggestions.length, 0), actionsThisMonth: actions?.n ?? 0,
    model: config().ANTHROPIC_API_KEY ? config().DISCO_MODEL : null,
  };
}
