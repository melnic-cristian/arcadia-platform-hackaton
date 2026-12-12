import type { SeedModule } from '../src/core/boot';
import { addDays, diffDays } from '../src/core/clock';
import type { Q } from '../src/core/db';
import { hash01 } from '../src/core/ids';
import { ANALYTICS_START, CITIES, LISTENER_GROWTH, PLAYLISTS, SHORTS, TRACKS, releaseId, trackId, videoId } from './analytics-data';
import { allocate } from './core';
import { ARTISTS, artistId } from './core-data';

const LAST = '2026-12-11';

/**
 * Daily values from release to the last data day: launch decay plus a long tail.
 * The first 28 days (or all days, when younger) sum to `total` exactly.
 */
function launchSeries(key: string, total: number, days: number, ramp?: { fromDay: number; over: number; factor: number }): number[] {
  const head = Math.min(28, days);
  const weights: number[] = [];
  for (let d = 0; d < head; d++) {
    let w = 0.55 * Math.exp(-d / 5) + 0.45 / (1 + d / 14);
    w *= 1 + 0.12 * (hash01(`${key}-w-${d}`) - 0.5);
    if (ramp && d >= ramp.fromDay) w *= 1 + (ramp.factor - 1) * Math.min(1, (d - ramp.fromDay + 1) / ramp.over);
    weights.push(w);
  }
  const out = allocate(total, weights);
  if (days > head) {
    const base = (out[head - 1] + out[head - 2] + out[head - 3]) / 3;
    for (let d = head; d < days; d++) {
      const level = Math.max(0.28, Math.pow(0.988, d - head + 1));
      out.push(Math.round(base * level * (1 + 0.1 * (hash01(`${key}-t-${d}`) - 0.5))));
    }
  }
  return out;
}

async function insertRows(q: Q, table: string, cols: [string, string][], rows: unknown[][]): Promise<void> {
  if (!rows.length) return;
  const arrays = cols.map((_, i) => rows.map((r) => r[i]));
  const unnest = cols.map(([, type], i) => `$${i + 1}::${type}[]`).join(', ');
  await q.exec(`insert into ${table} (${cols.map((c) => c[0]).join(', ')}) select * from unnest(${unnest}) on conflict do nothing`, arrays);
}

function jitterShares(key: string, base: [string, number][]): { label: string; sharePct: number }[] {
  const raw = base.map(([label, v], i) => [label, v * (1 + 0.3 * (hash01(`${key}-${i}`) - 0.5))] as const);
  const parts = allocate(100, raw.map((r) => r[1]));
  return raw.map((r, i) => ({ label: r[0], sharePct: parts[i] }));
}

async function run(q: Q): Promise<void> {
  for (const t of ['analytics_track_daily', 'analytics_video_daily', 'analytics_channel_daily', 'analytics_track_meta', 'analytics_artist_cities']) {
    await q.exec(`delete from ${t}`);
  }

  // ---- tracks, releases (one single per track), official videos, shorts
  for (const t of TRACKS) {
    await q.exec(
      `insert into tracks (id, artist_id, title, isrc, released_on, duration_s) values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do update set title = excluded.title, released_on = excluded.released_on, duration_s = excluded.duration_s`,
      [trackId(t.key), artistId(t.artist), t.title, 'RO-ARC-' + t.released.slice(2, 4) + '-' + String(Math.floor(hash01(t.key) * 90000) + 10000), t.released, t.durationS],
    );
  }
  // oldest first so previous_release_id always exists
  for (const t of [...TRACKS].sort((a, b) => a.released.localeCompare(b.released))) {
    await q.exec(
      `insert into releases (id, artist_id, title, kind, released_on, lead_track_id, previous_release_id) values ($1, $2, $3, 'single', $4, $5, $6)
       on conflict (id) do update set title = excluded.title, released_on = excluded.released_on, previous_release_id = excluded.previous_release_id`,
      [releaseId(t.key), artistId(t.artist), t.title, t.released, trackId(t.key), t.prev ? releaseId(t.prev) : null],
    );
    await q.exec(
      `insert into videos (id, artist_id, track_id, title, kind, published_at, duration_s) values ($1, $2, $3, $4, 'video', ($5 || ' 12:00')::timestamp at time zone 'Europe/Bucharest', $6)
       on conflict (id) do update set title = excluded.title, published_at = excluded.published_at`,
      [videoId(t.key), artistId(t.artist), trackId(t.key), `${t.title} (Official Video)`, t.released, t.durationS + 12],
    );
  }
  for (const s of SHORTS) {
    const track = TRACKS.find((t) => t.key === s.track)!;
    await q.exec(
      `insert into videos (id, artist_id, track_id, title, kind, published_at, duration_s) values ($1, $2, $3, $4, 'short', ($5 || ' 18:00')::timestamp at time zone 'Europe/Bucharest', $6)
       on conflict (id) do update set title = excluded.title, published_at = excluded.published_at`,
      [videoId(s.key), artistId(track.artist), trackId(s.track), s.title, s.published, s.durationS],
    );
  }

  // ---- daily series
  const totalDays = diffDays(LAST, ANALYTICS_START) + 1;
  // per artist, per channel, per day index: plays
  const channelPlays = new Map<string, number[]>();
  const add = (artist: string, channel: string, date: string, n: number) => {
    const k = `${artist}|${channel}`;
    if (!channelPlays.has(k)) channelPlays.set(k, new Array(totalDays).fill(0));
    const i = diffDays(date, ANALYTICS_START);
    if (i >= 0 && i < totalDays) channelPlays.get(k)![i] += n;
  };

  const trackRows: unknown[][] = [];
  const videoRows: unknown[][] = [];
  for (const t of TRACKS) {
    const days = diffDays(LAST, t.released) + 1;
    const sp = launchSeries(t.key + '-sp', t.spotify, days, t.ramp);
    const am = launchSeries(t.key + '-am', t.apple, days, t.ramp && { ...t.ramp, factor: 1 + (t.ramp.factor - 1) * 0.6 });
    const yt = launchSeries(t.key + '-yt', t.youtube, days, t.ramp);
    for (let d = 0; d < days; d++) {
      const date = addDays(t.released, d);
      const spListeners = Math.round(sp[d] / t.ratio);
      const shazams = Math.round((sp[d] + am[d]) * (0.008 + 0.004 * hash01(`${t.key}-shz-${d}`)));
      trackRows.push([trackId(t.key), 'spotify', date, sp[d], spListeners, Math.round((spListeners * t.saveRate) / 100), 0, 0]);
      trackRows.push([trackId(t.key), 'apple_music', date, am[d], Math.round(am[d] / (t.ratio - 0.2)), 0, shazams, Math.round(am[d] * 0.0016)]);
      trackRows.push([trackId(t.key), 'youtube', date, yt[d], Math.round(yt[d] / 1.4), 0, 0, 0]);
      videoRows.push([videoId(t.key), date, yt[d], Math.round((yt[d] * t.durationS * 0.52) / 60), Math.round(yt[d] * 0.0018)]);
      add(t.artist, 'spotify', date, sp[d]);
      add(t.artist, 'apple_music', date, am[d]);
      add(t.artist, 'youtube', date, yt[d]);
      add(t.artist, 'shazam', date, shazams);
    }
  }
  for (const s of SHORTS) {
    const track = TRACKS.find((t) => t.key === s.track)!;
    const days = diffDays(LAST, s.published) + 1;
    const views = launchSeries(s.key, s.views, days, s.ramp);
    for (let d = 0; d < days; d++) {
      const date = addDays(s.published, d);
      videoRows.push([videoId(s.key), date, views[d], Math.round((views[d] * s.avgViewS) / 60), Math.round(views[d] * 0.0009)]);
      add(track.artist, 'youtube', date, views[d]);
    }
  }
  await insertRows(q, 'analytics_track_daily', [['track_id', 'uuid'], ['channel', 'text'], ['date', 'date'], ['plays', 'int'], ['listeners', 'int'], ['saves', 'int'], ['shazams', 'int'], ['purchases', 'int']], trackRows);
  await insertRows(q, 'analytics_video_daily', [['video_id', 'uuid'], ['date', 'date'], ['views', 'int'], ['watch_minutes', 'int'], ['subscribers_gained', 'int']], videoRows);

  // ---- channel totals: modelled tracks + steady back catalogue; Spotify "listeners" is monthly listeners as of that day
  const channelRows: unknown[][] = [];
  for (const a of ARTISTS) {
    const growth = LISTENER_GROWTH[a.key];
    for (let i = 0; i < totalDays; i++) {
      const date = addDays(ANALYTICS_START, i);
      const back = totalDays - 1 - i;
      const monthly = Math.round(a.monthlyListeners / Math.pow(1 + growth, back / 30));
      const dow = new Date(date + 'T00:00:00Z').getUTCDay();
      const week = dow === 5 || dow === 6 ? 1.08 : 1;
      const catalogue = monthly * 0.085 * week * (1 + 0.06 * (hash01(`${a.key}-bc-${i}`) - 0.5));
      const sp = Math.round(catalogue) + (channelPlays.get(`${a.key}|spotify`)?.[i] ?? 0);
      const am = Math.round(catalogue * 0.31) + (channelPlays.get(`${a.key}|apple_music`)?.[i] ?? 0);
      const yt = Math.round(catalogue * 0.42) + (channelPlays.get(`${a.key}|youtube`)?.[i] ?? 0);
      const sh = Math.round(catalogue * 0.011) + (channelPlays.get(`${a.key}|shazam`)?.[i] ?? 0);
      channelRows.push([artistId(a.key), 'spotify', date, sp, i === totalDays - 1 ? a.monthlyListeners : monthly]);
      channelRows.push([artistId(a.key), 'apple_music', date, am, Math.round(am / 2.3)]);
      channelRows.push([artistId(a.key), 'youtube', date, yt, Math.round(yt / 1.5)]);
      channelRows.push([artistId(a.key), 'shazam', date, sh, sh]);
    }
  }
  await insertRows(q, 'analytics_channel_daily', [['artist_id', 'uuid'], ['channel', 'text'], ['date', 'date'], ['plays', 'int'], ['listeners', 'int']], channelRows);

  // ---- cities (streaming listeners only)
  for (const a of ARTISTS) {
    CITIES[a.key].forEach(([city, country, share], i) => {
      void q; // rows inserted below
      cityRows.push([artistId(a.key), 'spotify', city, country, share, Math.round((a.monthlyListeners * share) / 100), i + 1]);
      const appleShare = Math.max(1, share + Math.round(4 * hash01(`${a.key}-${city}-am`)) - 2);
      cityRows.push([artistId(a.key), 'apple_music', city, country, appleShare, Math.round((a.monthlyListeners * 0.32 * appleShare) / 100), i + 1]);
    });
  }
  await insertRows(q, 'analytics_artist_cities', [['artist_id', 'uuid'], ['channel', 'text'], ['city', 'text'], ['country', 'text'], ['share_pct', 'numeric'], ['listeners', 'int'], ['rank', 'int']], cityRows);
  cityRows.length = 0;

  // ---- per-track meta
  for (const t of TRACKS) {
    const sources = jitterShares(t.key + '-src', [['Algorithmic', 34], ['Editorial playlists', 22], ['Listener playlists', 18], ['Library and profile', 26]]);
    const picks = PLAYLISTS.map((p, i) => ({ p, r: hash01(`${t.key}-pl-${i}`) }))
      .filter((x) => x.p.kind === 'algorithmic' || x.r < 0.6 || (t.key === 'club-volta' && (x.p.name === 'Hot Hits România' || x.p.name === 'Club Bucharest 2026')))
      .slice(0, 5)
      .map((x, i) => ({ name: x.p.name, kind: x.p.kind, followers: x.p.followers, added_on: addDays(t.released, 1 + i * 3) }));
    // share of this song's listeners per city: the artist's shares, moved a little per song (they do not add up to 100: other cities exist)
    const near = (k: string) => CITIES[t.artist].slice(0, 5).map(([c, , s], i) => ({ city: c, sharePct: Math.max(1, Math.round(s * (1 + 0.3 * (hash01(`${t.key}-${k}-${i}`) - 0.5)))) }));
    const cities = near('city');
    await q.exec(`insert into analytics_track_meta (track_id, channel, sources, playlists, cities) values ($1, 'spotify', $2::jsonb, $3::jsonb, $4::jsonb)`, [
      trackId(t.key), JSON.stringify(sources), JSON.stringify(picks), JSON.stringify(cities),
    ]);
    const shazamCities = near('shz');
    await q.exec(`insert into analytics_track_meta (track_id, channel, cities) values ($1, 'apple_music', $2::jsonb)`, [trackId(t.key), JSON.stringify(shazamCities)]);
    const volta = t.key === 'club-volta';
    const j = (base: number, k: string) => (volta ? base : Math.max(5, Math.round(base * (1 + 0.2 * (hash01(`${t.key}-${k}`) - 0.5)))));
    const retention = [{ label: '0:30', pct: j(78, 'r1') }, { label: '1:00', pct: j(61, 'r2') }, { label: '2:00', pct: j(44, 'r3') }, { label: 'End', pct: j(31, 'r4') }];
    const traffic = volta
      ? [['Shorts feed', 41], ['Suggested videos', 27], ['Search', 14], ['External', 9], ['Browse', 9]].map(([label, sharePct]) => ({ label, sharePct }))
      : jitterShares(t.key + '-tr', [['Suggested videos', 34], ['Shorts feed', 24], ['Search', 19], ['External', 11], ['Browse', 12]]);
    await q.exec(`insert into analytics_track_meta (track_id, channel, retention, traffic) values ($1, 'youtube', $2::jsonb, $3::jsonb)`, [
      trackId(t.key), JSON.stringify(retention), JSON.stringify(traffic),
    ]);
  }
}
const cityRows: unknown[][] = [];

export const managementAnalyticsSeed: SeedModule = { name: 'management-analytics', version: '2', run };
