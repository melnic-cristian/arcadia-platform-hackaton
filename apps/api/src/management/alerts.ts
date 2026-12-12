import { demoNow, demoToday, lastDataDay } from '../core/clock';
import { db } from '../core/db';
import { management } from '../contracts';
import { fmt } from './filters';
import { EventRow, loadEvents, usualAt } from './metrics';
import { loadTemplates, TemplateRow } from './templates';

export type Alert = management.Alert;

/** The baseline "behind" rule (pace < 0.85). Drives the Overview KPI independently of templates. */
export function behind(events: EventRow[]): EventRow[] {
  return events.filter((e) => e.daysOut >= 0 && e.pace != null && e.pace < 0.85 && e.status !== 'sold_out');
}

export async function last7(eventId: string): Promise<number> {
  const r = await db.one<{ n: number }>(
    `select coalesce(sum(qty), 0)::int as n from sales_orders where event_id = $1 and created_at >= (($2::date - 6)::timestamp at time zone 'Europe/Bucharest')`,
    [eventId, lastDataDay()],
  );
  return r?.n ?? 0;
}
export function usual7(e: EventRow): number | null {
  const now = usualAt(e.usualCurve, e.daysOut);
  const before = usualAt(e.usualCurve, e.daysOut + 7);
  return now == null || before == null ? null : Math.round(((now - before) / 100) * e.capacity);
}

function triggers(t: TemplateRow, rule: string) {
  return t.triggers.filter((x) => x.rule === rule);
}

/**
 * Every alert, deterministic and without the model, ordered sales → releases → news.
 * templateIds lists the enabled templates whose triggers match.
 */
export async function computeAlerts(): Promise<Alert[]> {
  const [templates, events] = await Promise.all([loadTemplates({ enabledOnly: true }), loadEvents({ upcomingOnly: true })]);
  const out: Alert[] = [];
  const acted = new Set(
    (await db.query<{ k: string }>(
      `select alert_key || '|' || template_id as k from campaigns where status = 'sent' and not is_test and not is_seed and alert_key is not null and template_id is not null`,
    )).map((r) => r.k),
  );

  // 1. Sales: an upcoming show whose pace is below a template's threshold.
  for (const e of events) {
    if (e.pace == null || e.status === 'sold_out') continue;
    const pacePct = Math.round(e.pace * 100);
    const key = `pace:${e.id}`;
    const matching = templates.filter(
      (t) =>
        triggers(t, 'pace_below').some((x) => e.pace! * 100 < Number(x.params?.threshold_pct ?? 0)) &&
        !(t.type === 'offer' && e.daysOut < (t.guardrails?.no_offers_last_days ?? 0)),
    );
    if (!matching.length) continue;
    const sold7 = await last7(e.id);
    out.push({
      key, rule: 'pace_below', severity: e.pace < 0.55 ? 'danger' : 'warning',
      title: `${e.artist} · ${e.city} behind pace`,
      detail: `${pacePct}% of usual pace, ${e.weeksOut} ${e.weeksOut === 1 ? 'week' : 'weeks'} out.`,
      eventId: e.id, artistId: e.artistId, releaseId: null, newsId: null,
      templateIds: matching.filter((t) => !acted.has(`${key}|${t.id}`)).map((t) => t.id),
      metrics: { pacePct, soldPct: e.soldPct, usualPct: e.usualPct, sold: e.sold, capacity: e.capacity, weeksOut: e.weeksOut, daysOut: e.daysOut, last7: sold7, usual7: usual7(e), city: e.city, artist: e.artist },
    });
  }

  // 2. Releases: inside a template's window with no push to the artist's followers since the release.
  const releaseTemplates = templates.filter((t) => triggers(t, 'release_no_push').length);
  const window = Math.max(0, ...releaseTemplates.flatMap((t) => triggers(t, 'release_no_push').map((x) => Number(x.params?.window_days ?? 42))));
  if (releaseTemplates.length) {
    const releases = await db.query<{ id: string; title: string; artist_id: string; artist: string; released_on: string; days: number; followers: number }>(
      `select r.id, r.title, r.artist_id, a.name as artist, r.released_on, ($1::date - r.released_on) as days,
              (select count(*)::int from follows f where f.artist_id = a.id) as followers
       from releases r join artists a on a.id = r.artist_id
       where a.status = 'roster' and r.released_on <= $1::date and r.released_on >= $1::date - $2::int
         and not exists (select 1 from campaigns c where c.artist_id = a.id and c.type = 'push' and c.status = 'sent' and not c.is_test
                           and c.sent_at >= r.released_on::timestamp at time zone 'Europe/Bucharest')
       order by r.released_on desc`,
      [demoToday(), window],
    );
    for (const r of releases) {
      const matching = releaseTemplates.filter((t) => triggers(t, 'release_no_push').some((x) => r.days <= Number(x.params?.window_days ?? 42)));
      if (!matching.length) continue;
      out.push({
        key: `release:${r.id}`, rule: 'release_no_push', severity: 'warning',
        title: `${r.title} has not been announced in the Fan app`,
        detail: `${fmt.n(r.followers)} fans follow ${r.artist} in the Fan app and none were notified.`,
        eventId: null, artistId: r.artist_id, releaseId: r.id, newsId: null, templateIds: matching.map((t) => t.id),
        metrics: { followers: r.followers, release: r.title, artist: r.artist, releasedOn: r.released_on, daysSinceRelease: r.days },
      });
    }
  }

  // 3. News: a risk or promo story from the last 7 days about a roster artist that nobody is watching.
  const news = await db.query<{ id: string; headline: string; artist_id: string; artist: string; category: string; risk: string; source: string; reach: number | null; shares: number | null }>(
    `select n.id, n.headline, n.artist_id, a.name as artist, x.category, x.risk, n.source, n.reach, n.shares
     from news_items n join news_analysis x on x.news_id = n.id join artists a on a.id = n.artist_id
     where a.status = 'roster' and x.category in ('risk', 'promo') and n.published_at > $1::timestamptz - interval '7 days'
       and not exists (select 1 from news_watches w where w.news_id = n.id)
     order by (x.category = 'risk') desc, n.published_at desc`,
    [demoNow().toISOString()],
  );
  for (const n of news) {
    const key = `news:${n.id}`;
    const matching = templates.filter((t) => triggers(t, 'news_flag').some((x) => ((x.params?.categories as string[]) ?? ['risk', 'promo']).includes(n.category)));
    if ([...acted].some((k) => k.startsWith(key + '|'))) continue;
    const upcoming = events.filter((e) => e.artistId === n.artist_id);
    out.push({
      key, rule: 'news_flag', severity: n.category === 'risk' ? (n.risk === 'low' ? 'warning' : 'danger') : 'info',
      title: n.headline,
      detail: `${n.category === 'risk' ? 'Risk' : 'Promo moment'} · ${n.source}${n.reach ? ` · reach ${fmt.k(n.reach)}` : ''}`,
      eventId: upcoming[0]?.id ?? null, artistId: n.artist_id, releaseId: null, newsId: n.id,
      // offers need a show to sell
      templateIds: matching.filter((t) => t.type === 'push' || upcoming.length).map((t) => t.id),
      metrics: { category: n.category, risk: n.risk, reach: n.reach, shares: n.shares, source: n.source, artist: n.artist },
    });
  }
  return out;
}

export function filterAlerts(alerts: Alert[], f: { eventId?: string; artistId?: string; releaseId?: string; newsId?: string }): Alert[] {
  if (f.eventId) return alerts.filter((a) => a.rule === 'pace_below' && a.eventId === f.eventId);
  if (f.releaseId) return alerts.filter((a) => a.releaseId === f.releaseId);
  if (f.newsId) return alerts.filter((a) => a.newsId === f.newsId);
  if (f.artistId) return alerts.filter((a) => a.artistId === f.artistId);
  return alerts;
}
