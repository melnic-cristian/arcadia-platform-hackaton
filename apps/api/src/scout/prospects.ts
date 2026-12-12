import { NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { addDays, demoNow } from '../core/clock';
import { db, Q } from '../core/db';
import { llmJson } from '../core/llm';
import { common, scout } from '../contracts';
import { allOk } from '../platform/ai-guard';

// Everything here reads scout_* tables only, and never scout_provider_refs (real identities).

export const SCOUT_PROMPT = `You are Disco, the assistant inside Arcadia Sound's talent scout app. You write short, plain, factual text for an A&R scout about unsigned artists. Artists are identified only by the pseudonym in the input; never guess or mention any other name. Only use numbers that appear in the input, written the same way. When two platforms move together it is a correlation, not proof. Never say where listeners live beyond the region labels you are given. Never suggest contacting the artist through the app or drafting messages: the scout reaches out elsewhere and only records it. Choose actions only from the allowed list in the input.`;

/** Facts → bullets, in the scout voice. Falls back to the facts as written. */
export async function scoutBullets(facts: string[]): Promise<common.AiBullets> {
  const clean = facts.filter(Boolean);
  const fallback: common.AiBullets = { bullets: clean, ai: false, label: 'From your data' };
  if (!clean.length) return fallback;
  const out = await llmJson({
    system: `${SCOUT_PROMPT}\n\nRewrite the facts as short bullets: one bullet per fact, same order, each under 25 words. Keep every number and every name exactly as written.`,
    input: { facts: clean },
    schema: z.object({ bullets: z.array(z.string()) }),
    validate: (v) => v.bullets.length === clean.length && allOk(v.bullets, clean, { maxWords: 28 }) && clean.every((f, i) => !/correlation/i.test(f) || /correlation/i.test(v.bullets[i])),
    maxTokens: 1200,
  });
  return out ? { bullets: out.bullets, ai: true, label: 'AI read' } : fallback;
}

export const FOLLOWER_METRICS = ['spotify_followers', 'youtube_subscribers', 'deezer_fans', 'lastfm_listeners', 'instagram_followers'];
export const METRIC: Record<string, { label: string; noun: string; platform: string }> = {
  spotify_followers: { label: 'Spotify followers', noun: 'followers', platform: 'Spotify' },
  spotify_monthly_listeners: { label: 'Spotify monthly listeners', noun: 'listeners', platform: 'Spotify' },
  youtube_subscribers: { label: 'YouTube subscribers', noun: 'subs', platform: 'YouTube' },
  youtube_views: { label: 'YouTube views', noun: 'views', platform: 'YouTube' },
  tiktok_sound_uses: { label: 'Short-video sound uses', noun: 'sound uses', platform: 'TikTok' },
  instagram_followers: { label: 'Instagram followers', noun: 'followers', platform: 'Instagram' },
  deezer_fans: { label: 'Deezer fans', noun: 'fans', platform: 'Deezer' },
  lastfm_listeners: { label: 'Last.fm listeners', noun: 'listeners', platform: 'Last.fm' },
  lastfm_playcount: { label: 'Last.fm plays', noun: 'plays', platform: 'Last.fm' },
  likes_per_view: { label: 'Engagement (likes per view)', noun: '%', platform: 'YouTube' },
};
const PROVIDER_LABEL: Record<string, string> = {
  spotify: 'Spotify', youtube: 'YouTube', manual: 'Typed in by the scout', instagram: 'Instagram', deezer: 'Deezer', lastfm: 'Last.fm', musicbrainz: 'MusicBrainz',
  chartmetric: 'Chartmetric', soundcharts: 'Soundcharts', demo: 'Demo',
};
/** Where a number comes from, in words. Demo numbers always say so. */
export const sourceOf = (provider: string, demo: boolean): string => (demo ? `${PROVIDER_LABEL[provider] ?? provider} · demo data` : PROVIDER_LABEL[provider] ?? provider);
export const n = (v: number): string => new Intl.NumberFormat('en-US').format(Math.round(v));
export const k = (v: number): string => (Math.abs(v) >= 1_000_000 ? `${(v / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M` : Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K` : n(v));
export const signedPct = (p: number, d = 0): string => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(d).replace(/\.0+$/, '')}%`;
export const dayMonth = (d: string | Date): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', day: 'numeric', month: 'short' }).format(typeof d === 'string' ? new Date(d.length === 10 ? `${d}T12:00:00Z` : d) : d);
export const periodDays = (p: string): number => (p === '7d' ? 7 : p === '90d' ? 90 : 30);

export interface Row extends scout.ProspectRow {
  country: string; labelStatus: string; distributor: string | null; firstReleaseOn: string | null; labelEvidence: { source: string; finding: string; verdict: string }[];
  breakdown: Record<string, any> | null; stageSince: Date | null; signedArtistId: string | null; trackedSince: Date; growthPct: number | null; growthMetric: string | null;
  scoreAtSigning: number | null; deal: string | null; signedAt: Date | null;
}

/** Prospect rows with the main follower metric and its growth over `days`. `where` uses alias p; $1 is the user, $2 the days. */
export async function loadRows(userId: string, days: number, where = 'true', params: unknown[] = [], q: Q = db): Promise<Row[]> {
  const rows = await q.query(
    `select p.*, (w.user_id is not null) as watching, gm.metric as g_metric, gm.v0, gm.vp, gm.provider as g_provider, (gm.is_demo or coalesce(gm.vp_demo, false)) as g_demo, gm.is_demo as g_last_demo, gm.captured_at as g_at
     from scout_prospects p
     left join scout_watchlist w on w.prospect_id = p.id and w.user_id = $1::uuid
     left join lateral (
       select * from (
         select distinct on (s.metric) s.metric, s.value as v0, s.provider, s.is_demo, s.captured_at,
                b.value as vp, b.is_demo as vp_demo
         from scout_metric_snapshots s
         left join lateral (select o.value, o.is_demo from scout_metric_snapshots o where o.prospect_id = p.id and o.metric = s.metric and o.captured_on <= s.captured_on - $2::int
                            order by o.captured_on desc limit 1) b on true
         where s.prospect_id = p.id and s.metric = any($3::text[])
         order by s.metric, s.captured_on desc
       ) x order by (x.vp is null), array_position($3::text[], x.metric::text) limit 1
     ) gm on true
     where ${where}`,
    [userId, days, FOLLOWER_METRICS, ...params],
  );
  const win = days === 7 ? '7d' : days === 90 ? '90d' : '30d';
  return rows.map((r): Row => {
    const growthPct = r.vp ? Math.round((r.v0 / r.vp - 1) * 1000) / 10 : null;
    return {
      id: r.id, pseudonym: r.pseudonym, initials: r.initials, genre: r.genre, city: r.city, regionTag: r.region_tag, score: r.score, headline: r.headline, headlineAi: r.headline_ai,
      growth30: r.g_metric ? { value: Number(r.v0), change: growthPct, changeWindow: win, source: r.g_demo && !r.g_last_demo ? `${sourceOf(r.g_provider, false)} · demo history` : sourceOf(r.g_provider, r.g_demo), demo: r.g_demo, at: r.g_at?.toISOString() ?? null } : null,
      growthLabel: `${METRIC[r.g_metric]?.noun ?? 'followers'}, ${days} d`, stage: r.stage, watching: r.watching, demo: r.is_demo,
      country: r.country, labelStatus: r.label_status, distributor: r.distributor, firstReleaseOn: r.first_release_on, labelEvidence: r.label_evidence ?? [], breakdown: r.score_breakdown,
      stageSince: r.stage_since, signedArtistId: r.signed_artist_id, trackedSince: r.tracked_since, growthPct, growthMetric: r.g_metric, scoreAtSigning: r.score_at_signing, deal: r.deal,
      signedAt: r.signed_at,
    };
  });
}
export function rowView(r: Row): scout.ProspectRow {
  return {
    id: r.id, pseudonym: r.pseudonym, initials: r.initials, genre: r.genre, city: r.city, regionTag: r.regionTag, score: r.score, headline: r.headline, headlineAi: r.headlineAi,
    growth30: r.growth30, growthLabel: r.growthLabel, stage: r.stage, watching: r.watching, demo: r.demo,
  };
}
export async function loadRow(userId: string, id: string, days = 30, q: Q = db): Promise<Row> {
  const [r] = await loadRows(userId, days, 'p.id = $4::uuid', [id], q);
  if (!r) throw new NotFoundException('Artist not found');
  return r;
}

const list = (csv?: string): string[] | null => {
  const v = (csv ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return v.length ? v : null;
};
/** Spikes count as "today" from a day before the frozen demo time on. */
export const spikeSince = (): string => new Date(demoNow().getTime() - 24 * 3_600_000).toISOString();
const PAGE = 30;

export async function discover(userId: string, query: scout.DiscoverQuery): Promise<scout.Discover> {
  const days = periodDays(query.period);
  // In Discover: not signed, not passed; "unsigned only" also hides anything with a label credit.
  const base = `p.stage is distinct from 'signed' and p.stage is distinct from 'passed' and ($4::boolean or p.label_status in ('self_released', 'unknown'))`;
  const [all, kpi, last] = await Promise.all([
    loadRows(userId, days, base, [query.label === 'any']),
    db.one<{ tracked: number; fresh: number; breaking: number; watch: number; spiked: number; pipeline: number; negotiating: number }>(
      `select count(*) filter (where stage is distinct from 'passed' and stage is distinct from 'signed')::int as tracked,
              count(*) filter (where tracked_since > $2::timestamptz - interval '7 days' and stage is distinct from 'signed')::int as fresh,
              count(*) filter (where score > 80 and stage is distinct from 'signed' and stage is distinct from 'passed')::int as breaking,
              (select count(*) from scout_watchlist where user_id = $1)::int as watch,
              (select count(distinct prospect_id) from scout_spikes where detected_at >= $3::timestamptz)::int as spiked,
              count(*) filter (where stage in ('discovered', 'contacted', 'negotiating'))::int as pipeline,
              count(*) filter (where stage = 'negotiating')::int as negotiating
       from scout_prospects`, [userId, demoNow().toISOString(), spikeSince()]),
    db.one<{ at: Date | null }>(`select max(captured_at) as at from scout_metric_snapshots`),
  ]);
  const genres = list(query.genres);
  const regions = list(query.regions);
  const rising = list(query.risingOn)?.map((r) => r.toLowerCase());
  const text = query.q?.trim().toLowerCase();
  const pre = all.filter((r) =>
    (!text || r.pseudonym.toLowerCase().includes(text) || (r.genre ?? '').toLowerCase().includes(text) || (r.city ?? '').toLowerCase().includes(text)) &&
    (!regions || regions.includes(r.regionTag ?? '')) && (query.minScore == null || (r.score ?? 0) >= query.minScore) &&
    (!rising || rising.every((p) => ((r.breakdown?.growingPlatforms as string[] | undefined) ?? []).includes(p))));
  const counts = new Map<string, number>();
  for (const r of pre) if (r.genre) counts.set(r.genre, (counts.get(r.genre) ?? 0) + 1);
  const items = pre.filter((r) => !genres || genres.includes(r.genre ?? ''));
  items.sort((a, b) =>
    query.sort === 'growth' ? (b.growthPct ?? -1e9) - (a.growthPct ?? -1e9)
      : query.sort === 'newest' ? b.trackedSince.getTime() - a.trackedSince.getTime()
        : (b.score ?? -1) - (a.score ?? -1) || a.pseudonym.localeCompare(b.pseudonym));
  const offset = Math.max(0, Number(query.cursor ?? 0) || 0);
  return {
    kpis: { tracked: kpi!.tracked, newThisWeek: kpi!.fresh, breakingOut: kpi!.breaking, onWatchlist: kpi!.watch, spikedToday: kpi!.spiked, inPipeline: kpi!.pipeline, negotiating: kpi!.negotiating },
    facets: { genres: [...counts].map(([genre, count]) => ({ genre, count })).sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre)) },
    matching: items.length, items: items.slice(offset, offset + PAGE).map(rowView), next: offset + PAGE < items.length ? String(offset + PAGE) : null,
    updatedAt: last?.at?.toISOString() ?? null, demoData: true,
  };
}

export async function search(userId: string, text: string): Promise<scout.SearchRow[]> {
  const rows = await loadRows(userId, 30, `p.pseudonym ilike '%' || $4::text || '%' or p.genre ilike '%' || $4::text || '%'`, [text.replace(/[%_\\]/g, '')]);
  return rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).slice(0, 20).map((r) => ({
    ...rowView(r), inPipeline: r.stage != null && r.stage !== 'passed', belowFilters: !['self_released', 'unknown'].includes(r.labelStatus) || r.score == null,
  }));
}

interface Snap { metric: string; captured_on: string; value: number; provider: string; is_demo: boolean; captured_at: Date }

export function verdictOf(r: { labelStatus: string; labelEvidence: { verdict: string }[] }): string {
  if (r.labelStatus === 'signed') return 'Signed';
  const v = r.labelEvidence.map((e) => e.verdict);
  if (v.some((x) => x === 'signed' || x === 'likely_signed') || r.labelStatus === 'likely_signed') return 'Unclear — check';
  return v.length && v.every((x) => x === 'self_released') ? 'Very likely unsigned' : 'Unclear — check';
}

/** Latest value per metric with its 30-day change. */
function metricMap(snaps: Snap[]): scout.ProspectProfile['metrics'] {
  const out: scout.ProspectProfile['metrics'] = {};
  for (const metric of new Set(snaps.map((s) => s.metric))) {
    const mine = snaps.filter((s) => s.metric === metric);
    const last = mine[mine.length - 1];
    const before = [...mine].reverse().find((s) => s.captured_on <= addDays(last.captured_on, -30));
    const pctChange = metric === 'likes_per_view' || !before || !before.value ? null : Math.round((last.value / before.value - 1) * 1000) / 10;
    out[metric] = {
      label: METRIC[metric]?.label ?? metric, value: Number(last.value), change: pctChange, changeWindow: pctChange == null ? null : '30d',
      // A real current value on top of demo history says so.
      source: !last.is_demo && pctChange != null && before?.is_demo ? `${sourceOf(last.provider, false)} · demo history` : sourceOf(last.provider, last.is_demo),
      demo: last.is_demo || (pctChange != null && Boolean(before?.is_demo)), at: last.captured_at.toISOString(),
    };
  }
  return out;
}

async function snapshots(id: string): Promise<Snap[]> {
  return db.query<Snap>(
    `select metric, captured_on, value, provider, is_demo, captured_at from scout_metric_snapshots
     where prospect_id = $1 and captured_on > (select max(captured_on) from scout_metric_snapshots where prospect_id = $1) - 96 order by metric, captured_on`, [id]);
}

export async function profile(userId: string, id: string): Promise<scout.ProspectProfile> {
  const r = await loadRow(userId, id);
  const [snaps, releases] = await Promise.all([
    snapshots(id),
    db.query(`select id, title, kind, tracks, released_on, plays, plays_growth_pct, is_demo from scout_releases where prospect_id = $1 order by released_on desc limit 12`, [id]),
  ]);
  const metrics = metricMap(snaps);
  let series: scout.ProspectProfile['series'] = null;
  const metric = r.growthMetric;
  const mine = snaps.filter((s) => s.metric === metric).slice(-90);
  if (metric && mine.length >= 2) {
    // "Median tracked artist": the median of the same metric across prospects, scaled to start where this artist started.
    const med = await db.query<{ captured_on: string; value: number }>(
      `select captured_on, percentile_cont(0.5) within group (order by value)::float as value from scout_metric_snapshots
       where metric = $1 and captured_on between $2 and $3 group by 1 having count(*) >= 3 order by 1`, [metric, mine[0].captured_on, mine[mine.length - 1].captured_on]);
    const scale = med.length && med[0].value ? Number(mine[0].value) / med[0].value : 0;
    // Knee: the 7 days with the largest gain.
    let knee: { date: string; delta: number } | null = null;
    for (let i = 7; i < mine.length; i++) {
      const delta = Number(mine[i].value) - Number(mine[i - 7].value);
      if (!knee || delta > knee.delta) knee = { date: mine[i].captured_on, delta };
    }
    let annotation: NonNullable<scout.ProspectProfile['series']>['annotation'] = null;
    if (knee && knee.delta > 0 && mine.length >= 28) {
      const rel = releases.find((x) => x.released_on <= knee!.date && x.released_on >= addDays(knee!.date, -21));
      annotation = {
        date: knee.date, ai: false,
        text: rel ? `+${n(knee.delta)} in the 7 days to ${dayMonth(knee.date)}, after "${rel.title}" came out: a correlation, not proof.` : `Fastest week: +${n(knee.delta)} in the 7 days to ${dayMonth(knee.date)}.`,
      };
    }
    series = {
      metric, label: METRIC[metric]?.label ?? metric, points: mine.map((s) => ({ date: s.captured_on, value: Number(s.value) })),
      median: scale ? med.map((m) => ({ date: m.captured_on, value: Math.round(m.value * scale) })) : [], annotation,
    };
  }
  const b = r.breakdown ?? {};
  const platforms = ((b.growingPlatforms as string[] | undefined) ?? []).map((p) => ({ spotify: 'Spotify', youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', deezer: 'Deezer', lastfm: 'Last.fm' })[p] ?? p);
  const fit = b.rosterFit === 1 ? `${r.genre} is a genre the roster does not have yet.` : b.rosterFit === 0.3 ? `${r.genre} is already on the roster.` : r.genre ? `${r.genre} sits next to genres already on the roster.` : '';
  const facts = [
    r.growth30 && r.growthPct != null ? `${METRIC[metric!]?.label ?? 'Followers'} went from ${n(r.growth30.value / (1 + r.growthPct / 100))} to ${n(r.growth30.value)} in 30 days (${signedPct(r.growthPct)}).` : '',
    platforms.length > 1 ? `Growing more than 10% in 30 days on ${platforms.length} platforms at once: ${platforms.join(', ')}. A correlation, not proof of one cause.`
      : platforms.length === 1 ? `Growing more than 10% in 30 days on ${platforms[0]} only.` : '',
    [b.releases6m ? `${b.releases6m} ${b.releases6m === 1 ? 'release' : 'releases'} in the last 6 months.` : '', b.likesPerViewPct != null ? `${b.likesPerViewPct}% likes per view.` : '', fit].filter(Boolean).join(' '),
  ];
  return {
    ...rowView(r), firstReleaseOn: r.firstReleaseOn, metrics, series,
    releases: releases.map((x) => ({ id: x.id, title: x.title, kind: x.kind, tracks: x.tracks, releasedOn: x.released_on, plays: x.plays, playsGrowthPct: x.plays_growth_pct == null ? null : Number(x.plays_growth_pct), demo: x.is_demo })),
    labelStatus: r.labelStatus, labelVerdict: verdictOf(r), labelEvidence: r.labelEvidence, why: await scoutBullets(facts), scoreBreakdown: r.breakdown, stageSince: r.stageSince?.toISOString() ?? null,
  };
}

export async function compare(userId: string, idsCsv: string): Promise<scout.Compare> {
  const ids = [...new Set(idsCsv.split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 4);
  if (!ids.every((i) => /^[0-9a-f-]{36}$/i.test(i))) throw new NotFoundException('Artist not found');
  const rows = await loadRows(userId, 30, 'p.id = any($4::uuid[])', [ids]);
  const ordered = ids.map((i) => rows.find((r) => r.id === i)).filter((r): r is Row => Boolean(r));
  const data = await Promise.all(ordered.map(async (r) => ({ r, m: metricMap(await snapshots(r.id)) })));
  const g90 = await db.query<{ prospect_id: string; pct: number | null }>(
    `select p.id as prospect_id, (p.score_breakdown->>'growth90Pct')::float as pct from scout_prospects p where p.id = any($1::uuid[])`, [ids]);
  const val = (f: (d: (typeof data)[number]) => string | null) => data.map(f);
  const fitWord = (v: unknown) => (v === 1 ? 'New genre for the roster' : v === 0.3 ? 'Genre already on the roster' : 'Close to a roster genre');
  const rowsOut = [
    { signal: 'Scout score', values: val((d) => (d.r.score ?? d.r.scoreAtSigning)?.toString() ?? null) },
    { signal: 'Spotify monthly listeners', values: val((d) => (d.m.spotify_monthly_listeners ? k(d.m.spotify_monthly_listeners.value) : null)) },
    { signal: 'Follower growth 30 d', values: val((d) => (d.r.growthPct != null ? signedPct(d.r.growthPct) : null)) },
    { signal: 'Follower growth 90 d', values: val((d) => { const p = g90.find((x) => x.prospect_id === d.r.id)?.pct; return p != null ? signedPct(p) : null; }) },
    { signal: 'YouTube subscribers 30 d', values: val((d) => (d.m.youtube_subscribers?.change != null ? signedPct(d.m.youtube_subscribers.change) : null)) },
    { signal: 'Releases in 6 months', values: val((d) => (d.r.breakdown?.releases6m != null ? String(d.r.breakdown.releases6m) : null)) },
    { signal: 'Engagement (likes per view)', values: val((d) => (d.m.likes_per_view ? `${d.m.likes_per_view.value}%` : null)) },
    { signal: 'Short-video sound uses', values: val((d) => (d.m.tiktok_sound_uses ? k(d.m.tiktok_sound_uses.value) : null)) },
    { signal: 'Platforms growing at once', values: val((d) => (d.r.breakdown ? `${d.r.breakdown.platformsGrowing ?? 0} of ${d.r.breakdown.platformsTracked ?? 0}` : null)) },
    { signal: 'Region', values: val((d) => [d.r.city, d.r.regionTag].filter(Boolean).join(' · ') || null) },
    { signal: 'Roster fit', values: val((d) => (d.r.breakdown ? fitWord(d.r.breakdown.rosterFit) : null)) },
    { signal: 'Label status', values: val((d) => verdictOf(d.r)) },
  ];
  // One fact per artist: the first signal where they lead.
  const leads: [string, (d: (typeof data)[number]) => number | null, (d: (typeof data)[number], v: number) => string][] = [
    ['growth', (d) => d.r.growthPct, (d, v) => `${d.r.pseudonym} has the fastest follower growth: ${signedPct(v)} in 30 days.`],
    ['engagement', (d) => d.m.likes_per_view?.value ?? null, (d, v) => `${d.r.pseudonym} has the highest engagement: ${v}% likes per view.`],
    ['cadence', (d) => d.r.breakdown?.releases6m ?? null, (d, v) => `${d.r.pseudonym} releases most often: ${v} releases in 6 months.`],
    ['platforms', (d) => d.r.breakdown?.platformsGrowing ?? null, (d, v) => `${d.r.pseudonym} is growing on ${v} platforms at once.`],
    ['fit', (d) => (d.r.breakdown?.rosterFit === 1 ? 1 : null), (d) => `${d.r.pseudonym} would bring a genre the roster does not have: ${d.r.genre}.`],
  ];
  const facts: string[] = [];
  const used = new Set<string>();
  for (const [, get, say] of leads) {
    const ranked = data.map((d) => ({ d, v: get(d) })).filter((x): x is { d: (typeof data)[number]; v: number } => x.v != null && x.v > 0).sort((a, b) => b.v - a.v);
    const top = ranked[0];
    if (!top || used.has(top.d.r.id) || (ranked[1] && ranked[1].v === top.v)) continue;
    used.add(top.d.r.id);
    facts.push(say(top.d, top.v));
    if (facts.length === 3) break;
  }
  return { prospects: ordered.map(rowView), rows: rowsOut, standsOut: data.length > 1 ? await scoutBullets(facts) : { bullets: [], ai: false, label: 'From your data' } };
}
