import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { AuthUser } from '../core/auth';
import { config } from '../core/config';
import { db, tx } from '../core/db';
import { hash01 } from '../core/ids';
import { parse } from '../core/validate';
import { scout } from '../contracts';
import { emit } from '../platform/events.service';
import { deezer } from './providers/deezer';
import { lastfm } from './providers/lastfm';
import { Candidate, mapGenre, Provider, ProviderError, Ref, ReleaseInfo } from './providers/types';
import { youtube } from './providers/youtube';
import { loadRow, METRIC, rowView } from './prospects';
import { pseudonymFor, releaseTitle } from './pseudonym';
import { bucharestSinceMidnight, parseTimes, secondsUntilNext } from './schedule-time';

// The provider job (SCOUT-DATA §8). The only code that reads scout_provider_refs.
// Real names exist here in memory only: nothing in this file logs, stores or returns one.

export const PROVIDERS: Provider[] = [deezer, youtube, lastfm];
const POOL_CAP = 500;
const NEW_PER_RUN = 120;

async function newProspect(c: Candidate, via: 'pool' | 'link'): Promise<string | null> {
  return tx(async (q) => {
    const known = await q.one<{ prospect_id: string }>(`select prospect_id from scout_provider_refs where provider = $1 and external_id = $2`, [c.ref.provider, c.ref.externalId]);
    if (known) return null;
    for (let attempt = 0; attempt < 40; attempt++) {
      const ps = pseudonymFor(c.ref.provider, c.ref.externalId, c.kind, c.country, attempt);
      if (await q.one(`select 1 from artists where lower(name) = lower($1)`, [ps.pseudonym])) continue;
      const row = await q.one<{ id: string }>(
        `insert into scout_prospects (pseudonym, initials, kind, genre, city, country, region_tag, added_via, is_demo) values ($1, $2, $3, $4, $5, $6, $7, $8, false)
         on conflict (pseudonym) do nothing returning id`,
        [ps.pseudonym, ps.initials, ps.kind, mapGenre(c.genres), ps.city, ps.country, ps.regionTag, via]);
      if (!row) continue;
      await q.exec(`insert into scout_provider_refs (prospect_id, provider, external_id) values ($1, $2, $3)`, [row.id, c.ref.provider, c.ref.externalId]);
      return row.id;
    }
    return null;
  });
}

/** Stores today's real values. The first time a metric is seen, 95 days of demo history are drawn behind it (SCOUT-DATA §2, option B). */
async function storeSnapshot(prospectId: string, provider: string, values: { metric: string; value: number }[]): Promise<number> {
  for (const v of values) {
    const first = !(await db.one(`select 1 from scout_metric_snapshots where prospect_id = $1 and metric = $2 limit 1`, [prospectId, v.metric]));
    await db.exec(
      `insert into scout_metric_snapshots (prospect_id, metric, captured_on, value, provider, is_demo) values ($1, $2, current_date, $3, $4, false)
       on conflict (prospect_id, metric, captured_on) do update set value = excluded.value, provider = excluded.provider, is_demo = false, captured_at = now()`,
      [prospectId, v.metric, v.value, provider]);
    if (!first || v.value <= 0) continue;
    const u = hash01(`${prospectId}-${v.metric}-g`);
    const flat = v.metric === 'likes_per_view';
    const r30 = flat ? 0 : Math.log(1 + (-0.02 + 0.5 * u ** 3));
    const r90 = flat ? 0 : r30 * (0.8 + 1.2 * hash01(`${prospectId}-${v.metric}-h`));
    const days = Array.from({ length: 95 }, (_, i) => i + 1);
    const vals = days.map((d) => {
      const back = v.value / Math.exp((r30 * Math.min(d, 30)) / 30 + (r90 * Math.max(0, d - 30)) / 60);
      return flat ? v.value : Math.max(1, Math.round(back));
    });
    await db.exec(
      `insert into scout_metric_snapshots (prospect_id, metric, captured_on, value, provider, is_demo)
       select $1, $2, current_date - d, v, $3, true from unnest($4::int[], $5::numeric[]) as t(d, v) on conflict do nothing`,
      [prospectId, v.metric, provider, days, vals]);
  }
  return values.length;
}

async function storeReleases(prospectId: string, ref: Ref, list: (ReleaseInfo & { genre?: string })[]): Promise<void> {
  if (!list.length) return;
  await tx(async (q) => {
    await q.exec(`delete from scout_releases where prospect_id = $1 and provider = $2`, [prospectId, ref.provider]);
    for (const [i, r] of list.entries()) {
      // Titles are fictional: generated from the provider id, never copied.
      await q.exec(`insert into scout_releases (prospect_id, title, kind, tracks, released_on, plays, provider, is_demo) values ($1, $2, $3, $4, $5, $6, $7, false)`,
        [prospectId, releaseTitle(ref.provider, ref.externalId, i), r.kind, r.tracks, r.releasedOn, r.plays ?? null, ref.provider]);
    }
    const checked = list.filter((r) => r.label !== 'unknown');
    const self = checked.filter((r) => r.label === 'self').length;
    const dist = checked.filter((r) => r.label === 'distributor');
    const labelled = checked.filter((r) => r.label === 'label').length;
    const evidence = [
      ...(self ? [{ source: 'Release label field', finding: `Artist's own name on ${self} of ${checked.length} releases checked`, verdict: 'self_released' }] : []),
      ...(dist.length ? [{ source: 'Distributor (℗ line)', finding: dist[0].distributor ?? 'A self-service distributor', verdict: 'self_released' }] : []),
      ...(labelled ? [{ source: 'Release label field', finding: `A label credit on ${labelled} of ${checked.length} releases checked`, verdict: 'likely_signed' }] : []),
      { source: 'Our roster and other majors', finding: 'Not listed', verdict: 'self_released' },
    ];
    const status = !checked.length ? 'unknown' : !labelled ? 'self_released' : self + dist.length ? 'unknown' : 'likely_signed';
    await q.exec(
      `update scout_prospects set label_status = $2, distributor = $3, label_evidence = $4::jsonb, genre = coalesce(genre, $5),
              first_release_on = least(coalesce(first_release_on, $6::date), $6::date), updated_at = now() where id = $1 and not is_seed`,
      [prospectId, status, dist[0]?.distributor ?? null, JSON.stringify(evidence), mapGenre(list.map((r) => r.genre ?? '').filter(Boolean)), list.map((r) => r.releasedOn).sort()[0]]);
  });
}

async function runProvider(p: Provider, runId: string): Promise<void> {
  let prospects = 0;
  let metrics = 0;
  let failed = 0;
  let lastError: string | null = null;
  const note = (e: unknown) => { failed++; lastError = e instanceof ProviderError ? e.message : `${p.id} request failed`; };
  try {
    if (p.discover) {
      const total = (await db.one<{ n: number }>(`select count(*)::int as n from scout_prospects where not is_seed`))!.n;
      if (total < POOL_CAP) {
        // Each market gets its own share, so a large one does not crowd out a small one.
        const markets = config().SCOUT_MARKETS.split(',').map((m) => m.trim().toUpperCase()).filter(Boolean);
        const share = Math.ceil(Math.min(NEW_PER_RUN, POOL_CAP - total) / Math.max(1, markets.length));
        for (const market of markets) {
          const found = await p.discover([market], share).catch((e) => { note(e); return []; });
          for (const c of found) await newProspect(c, 'pool');
        }
      }
    }
    const refs = await db.query<{ prospect_id: string; external_id: string; has_releases: boolean }>(
      `select r.prospect_id, r.external_id, exists (select 1 from scout_releases x where x.prospect_id = r.prospect_id and x.provider = r.provider) as has_releases
       from scout_provider_refs r join scout_prospects p on p.id = r.prospect_id where r.provider = $1 and p.stage is distinct from 'signed'`, [p.id]);
    for (const r of refs) {
      const ref: Ref = { provider: p.id, externalId: r.external_id };
      try {
        const n = await storeSnapshot(r.prospect_id, p.id, await p.snapshot(ref));
        if (n) prospects++;
        metrics += n;
        if (p.releases && !r.has_releases) await storeReleases(r.prospect_id, ref, await p.releases(ref));
      } catch (e) {
        note(e);
      }
    }
    await db.exec(`update scout_provider_runs set finished_at = now(), status = $2, prospects = $3, metrics = $4, error = $5 where id = $1`,
      [runId, failed === 0 ? 'ok' : prospects ? 'partial' : 'failed', prospects, metrics, failed ? `${failed} failed: ${lastError}` : null]);
  } catch (e) {
    note(e);
    await db.exec(`update scout_provider_runs set finished_at = now(), status = 'failed', prospects = $2, metrics = $3, error = $4 where id = $1`, [runId, prospects, metrics, lastError]);
  }
}

const PLATFORM: Record<string, string> = { spotify: 'Spotify', youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', deezer: 'Deezer', lastfm: 'Last.fm' };

/** Scores, headlines for prospects that have none, and the spike rule (SCOUT-DATA §6). */
export async function afterRun(): Promise<void> {
  await db.exec(`select scout_refresh_scores(current_date)`);
  const rows = await db.query<{ id: string; genre: string | null; b: Record<string, any> | null }>(`select id, genre, score_breakdown as b from scout_prospects where not is_seed and not headline_ai and stage is distinct from 'signed'`);
  for (const r of rows) {
    const b = r.b ?? {};
    const growing = ((b.growingPlatforms as string[] | undefined) ?? []).map((x) => PLATFORM[x] ?? x);
    const label = METRIC[b.growthMetric as string]?.label ?? 'Followers';
    const headline =
      growing.length >= 2 ? `Growing on ${growing.slice(0, -1).join(', ')} and ${growing[growing.length - 1]} at once`
        : b.growth30Pct >= 12 ? `${label} up ${Math.round(b.growth30Pct)}% in 30 days`
          : b.releases6m >= 3 ? `${b.releases6m} releases in 6 months`
            : b.rosterFit === 1 && r.genre ? `Would bring ${r.genre} to the roster`
              : b.likesPerViewPct >= 6 ? `${b.likesPerViewPct}% likes per view`
                : 'Steady numbers; no clear momentum yet';
    await db.exec(`update scout_prospects set headline = $2 where id = $1 and headline is distinct from $2`, [r.id, headline]);
  }
  // A spike needs two real days in a row: yesterday's and today's value both from a provider.
  const spikes = await db.query<{ prospect_id: string; metric: string; delta: number; multiple: number }>(
    `with d as (
       select s.prospect_id, s.metric, s.captured_on, s.is_demo, s.value - lag(s.value) over w as delta, lag(s.is_demo) over w as prev_demo, lag(s.captured_on) over w as prev_on
       from scout_metric_snapshots s
       where s.metric in ('spotify_followers', 'youtube_subscribers', 'deezer_fans', 'lastfm_listeners', 'instagram_followers', 'tiktok_sound_uses', 'youtube_views')
         and s.captured_on > current_date - 31
       window w as (partition by s.prospect_id, s.metric order by s.captured_on)
     ), usual as (
       select prospect_id, metric, percentile_cont(0.5) within group (order by delta) as med from d where captured_on < current_date and delta is not null group by 1, 2
     )
     select t.prospect_id, t.metric, t.delta, round((t.delta / greatest(coalesce(u.med, 0)::numeric, f.floor))::numeric, 1) as multiple
     from d t left join usual u on u.prospect_id = t.prospect_id and u.metric = t.metric
     cross join lateral (select case when t.metric in ('tiktok_sound_uses', 'youtube_views') then 500 else 50 end::numeric as floor) f
     where t.captured_on = current_date and not t.is_demo and t.prev_demo = false and t.prev_on = current_date - 1
       and t.delta >= 4 * greatest(coalesce(u.med, 0)::numeric, f.floor)
       and not exists (select 1 from scout_spikes x where x.prospect_id = t.prospect_id and x.metric = t.metric and x.detected_at::date = current_date)`);
  for (const s of spikes) {
    await tx(async (q) => {
      const latest = await q.one<{ title: string }>(`select title from scout_releases where prospect_id = $1 order by released_on desc limit 1`, [s.prospect_id]);
      const related = spikes.filter((x) => x.prospect_id === s.prospect_id && x.metric !== s.metric).map((x) => ({ metric: x.metric, delta: Number(x.delta), window: 'in the same 24 hours' }));
      const row = await q.one<{ id: string }>(
        `insert into scout_spikes (prospect_id, metric, delta, multiple, facts) values ($1, $2, $3, $4, $5::jsonb) returning id`,
        [s.prospect_id, s.metric, s.delta, s.multiple, JSON.stringify({ related, latestRelease: latest?.title ?? null })]);
      await emit(q, 'scout.spike', { roles: ['scout'] }, { prospectId: s.prospect_id, spikeId: row!.id });
    });
  }
}

let running = false;
export const isRunning = (): boolean => running;

/** Starts a run in the background and returns its run rows. One run at a time. */
export async function startRun(only?: string): Promise<{ runIds: string[] }> {
  if (running) return { runIds: [] };
  const chosen = PROVIDERS.filter((p) => p.enabled() && (!only || p.id === only));
  const ids: string[] = [];
  for (const p of chosen) ids.push((await db.one<{ id: string }>(`insert into scout_provider_runs (provider) values ($1) returning id`, [p.id]))!.id);
  if (!chosen.length) return { runIds: [] };
  running = true;
  void (async () => {
    try {
      for (const [i, p] of chosen.entries()) await runProvider(p, ids[i]);
      await afterRun();
    } catch {
      console.error('[scout] provider run failed');
    } finally {
      running = false;
      console.log(`[scout] provider run finished (${chosen.map((p) => p.id).join(', ')})`);
    }
  })();
  return { runIds: ids };
}

export async function providerStatus(): Promise<scout.ProviderStatus[]> {
  const runs = await db.query(`select distinct on (provider) provider, coalesce(finished_at, started_at) as at, status, prospects, metrics from scout_provider_runs order by provider, started_at desc`);
  return PROVIDERS.map((p) => {
    const r = runs.find((x) => x.provider === p.id);
    return { provider: p.id, label: p.label, enabled: p.enabled(), lastRun: r ? { at: r.at.toISOString(), status: r.status, prospects: r.prospects, metrics: r.metrics } : null, metrics: p.metrics };
  });
}

/** Track an artist from a link. The link is read once to find the provider id and is not kept. */
export async function trackLink(user: AuthUser, raw: unknown): Promise<scout.TrackResult> {
  const b = parse(scout.TrackBody, raw);
  const p = PROVIDERS.find((x) => x.enabled() && x.handles?.(b.url));
  if (!p?.resolveUrl) {
    const tiktok = /tiktok\.com/i.test(b.url);
    return { status: 'unsupported', prospect: null, message: tiktok ? 'TikTok has no official data route. Track the artist from a Deezer or YouTube link instead.' : `This link cannot be tracked. Supported: ${PROVIDERS.filter((x) => x.enabled() && x.handles).map((x) => x.label).join(', ')} artist links.` };
  }
  let c: Candidate | null;
  try {
    c = await p.resolveUrl(b.url);
  } catch {
    return { status: 'unsupported', prospect: null, message: `${p.label} did not answer. Try again in a minute.` };
  }
  if (!c) return { status: 'unsupported', prospect: null, message: `No artist was found behind this ${p.label} link.` };
  const known = await db.one<{ prospect_id: string }>(`select prospect_id from scout_provider_refs where provider = $1 and external_id = $2`, [c.ref.provider, c.ref.externalId]);
  if (known) return { status: 'already_tracked', prospect: rowView(await loadRow(user.id, known.prospect_id)), message: 'This artist is already tracked.' };
  const id = await newProspect(c, 'link');
  if (!id) return { status: 'unsupported', prospect: null, message: 'This artist could not be added. Try again.' };
  try {
    await storeSnapshot(id, p.id, await p.snapshot(c.ref));
    if (p.releases) await storeReleases(id, c.ref, await p.releases(c.ref));
  } catch {
    // The numbers arrive with the next run.
  }
  await afterRun();
  if (b.startIn) {
    await tx(async (q) => {
      await q.exec(`update scout_prospects set stage = 'discovered', stage_since = now(), owner_user_id = $2 where id = $1`, [id, user.id]);
      await q.exec(`insert into scout_log (prospect_id, user_id, kind, note, meta) values ($1, $2, 'added', 'Added from a link', '{"stageTo":"discovered"}')`, [id, user.id]);
      await emit(q, 'scout.stage_changed', { roles: ['scout'] }, { prospectId: id, stage: 'discovered' });
    });
  }
  return { status: 'tracked', prospect: rowView(await loadRow(user.id, id)), message: 'Tracked. The name shown is fictional; the numbers are real.' };
}

/** Daily at the times in SCOUT_CRON_TIMES (Europe/Bucharest, default 06:00), when SCOUT_CRON_ENABLED is true. */
@Injectable()
export class ScoutSchedule implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;

  onModuleInit(): void {
    if (config().SCOUT_CRON_ENABLED !== 'true') {
      console.log('[scout] daily provider run is off (SCOUT_CRON_ENABLED)');
      return;
    }
    this.arm();
  }
  onModuleDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }
  private arm(): void {
    const times = parseTimes(config().SCOUT_CRON_TIMES);
    const wait = secondsUntilNext(bucharestSinceMidnight(new Date()), times);
    if (wait == null) {
      console.error('[scout] SCOUT_CRON_TIMES has no valid HH:MM time: daily provider run is off');
      return;
    }
    const at = new Date(Date.now() + wait * 1000);
    console.log(`[scout] next provider run at ${new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', dateStyle: 'medium', timeStyle: 'short' }).format(at)} (Europe/Bucharest)`);
    this.timer = setTimeout(() => {
      console.log('[scout] scheduled provider run starting');
      void startRun().catch(() => undefined);
      this.arm();
    }, wait * 1000);
    this.timer.unref();
  }
}
