import { NotFoundException } from '@nestjs/common';
import { addDays, demoToday, diffDays, lastDataDay } from '../core/clock';
import { db } from '../core/db';
import { management } from '../contracts';
import { phraseFacts } from './ai';
import { computeAlerts } from './alerts';
import { changePct, DEMO_DATA, echo, fmt, pct, Range } from './filters';

export const SOURCE = 'Source: analytics integration (Spotify for Artists, YouTube Analytics, Apple Music for Artists), synced daily at 06:00';
const LABEL: Record<string, string> = { spotify: 'Spotify', youtube: 'YouTube', apple_music: 'Apple Music', shazam: 'Shazam' };
const STREAMING = ['spotify', 'youtube', 'apple_music'];

/** Daily tables stop at the last full day. */
function bounds(r: Range) {
  const last = lastDataDay();
  return { from: r.from, to: r.to > last ? last : r.to, prevFrom: r.prevFrom, prevTo: r.prevTo };
}
const base = (r: Range) => ({ demoData: DEMO_DATA, source: SOURCE, filters: echo(r) });

async function channelTotals(artistIds: string[] | null, from: string, to: string) {
  const rows = await db.query<{ channel: string; plays: number }>(
    `select channel, sum(plays)::bigint as plays from analytics_channel_daily where date between $1 and $2 and ($3::uuid[] is null or artist_id = any($3)) group by 1`,
    [from, to, artistIds],
  );
  return Object.fromEntries(rows.map((x) => [x.channel, Number(x.plays)])) as Record<string, number>;
}

async function songs(r: Range, channel: string | null, limit: number): Promise<management.SongListItem[]> {
  const b = bounds(r);
  const rows = await db.query(
    `select t.id, t.title, a.name as artist, t.artist_id, t.released_on,
            coalesce(sum(d.plays) filter (where d.date between $1 and $2), 0)::int as plays,
            sum(d.plays) filter (where d.date between $3 and $4)::int as prev
     from tracks t join artists a on a.id = t.artist_id
     left join analytics_track_daily d on d.track_id = t.id and ($5::text is null or d.channel = $5)
     where ($6::uuid[] is null or t.artist_id = any($6))
     group by t.id, a.name order by plays desc, t.released_on desc limit $7`,
    [b.from, b.to, b.prevFrom ?? '1900-01-01', b.prevTo ?? '1900-01-01', channel, r.artistIds, limit],
  );
  return rows.map((x) => ({ id: x.id, title: x.title, artist: x.artist, artistId: x.artist_id, releasedOn: x.released_on, plays: x.plays, changePct: changePct(x.plays, x.prev) }));
}

export async function channelsView(r: Range): Promise<management.ChannelsView> {
  const b = bounds(r);
  const [cur, prev, top, listeners, topPer] = await Promise.all([
    channelTotals(r.artistIds, b.from, b.to),
    b.prevFrom && b.prevTo ? channelTotals(r.artistIds, b.prevFrom, b.prevTo) : null,
    songs(r, null, 5),
    db.one<{ n: number }>(`select coalesce(sum(listeners), 0)::int as n from analytics_channel_daily where channel = 'spotify' and date = $1 and ($2::uuid[] is null or artist_id = any($2))`, [b.to, r.artistIds]),
    db.query<{ channel: string; title: string }>(
      `select distinct on (d.channel) d.channel, t.title from analytics_track_daily d join tracks t on t.id = d.track_id
       where d.date between $1 and $2 and ($3::uuid[] is null or t.artist_id = any($3)) group by d.channel, t.title order by d.channel, sum(d.plays) desc`,
      [b.from, b.to, r.artistIds]),
  ]);
  const total = STREAMING.reduce((s, c) => s + (cur[c] ?? 0), 0);
  const prevTotal = prev ? STREAMING.reduce((s, c) => s + (prev[c] ?? 0), 0) : null;
  const channels = [...STREAMING, 'shazam'].map((c) => ({ channel: c, label: LABEL[c], value: cur[c] ?? 0, changePct: changePct(cur[c] ?? 0, prev?.[c]) }));

  const days = diffDays(b.to, b.from) + 1;
  const size = days <= 14 ? 1 : days <= 120 ? 7 : 30;
  const daily = await db.query<{ date: string; channel: string; plays: number }>(
    `select date, channel, sum(plays)::int as plays from analytics_channel_daily where date between $1 and $2 and channel <> 'shazam' and ($3::uuid[] is null or artist_id = any($3)) group by 1, 2`,
    [b.from, b.to, r.artistIds],
  );
  const bars: management.ChannelsView['bars'] = [];
  for (let i = 0; i < days; i += size) {
    const from = addDays(b.from, i);
    const to = addDays(b.from, Math.min(i + size, days) - 1);
    const sum = (c: string) => daily.filter((d) => d.channel === c && d.date >= from && d.date <= to).reduce((s, d) => s + d.plays, 0);
    bars.push({ label: fmt.dayMonth(from), from, to, spotify: sum('spotify'), youtube: sum('youtube'), apple_music: sum('apple_music') });
  }
  const moved = channels.filter((c) => c.changePct != null && c.channel !== 'shazam').sort((x, y) => Math.abs(y.changePct!) - Math.abs(x.changePct!))[0];
  const facts = [
    prevTotal ? `Total plays were ${fmt.k(total)} in the ${r.label.toLowerCase()}, ${fmt.signed(changePct(total, prevTotal)!, 1)} ${r.prevLabel}.` : `Total plays were ${fmt.k(total)} in the ${r.label.toLowerCase()}.`,
    moved ? `${moved.label} moved most: ${fmt.signed(moved.changePct!, 1)}.` : '',
    top[0] ? `"${top[0].title}" by ${top[0].artist} is the most played song: ${fmt.k(top[0].plays)} plays.` : '',
  ];
  return {
    ...base(r),
    kpis: { total: { value: total, changePct: changePct(total, prevTotal) }, channels },
    bars,
    table: channels.map((c) => ({
      channel: c.channel, label: c.label, plays: c.value, changePct: c.changePct, listeners: c.channel === 'spotify' ? listeners?.n ?? null : null,
      topSong: topPer.find((t) => t.channel === c.channel)?.title ?? (c.channel === 'shazam' ? top[0]?.title ?? null : null), sharePct: c.channel === 'shazam' ? 0 : pct(c.value, total),
    })),
    topSongs: top, insights: await phraseFacts(facts),
  };
}

const RELEASE_SQL = `
  select r.id, r.title, r.kind, r.artist_id, a.name as artist, r.released_on, r.lead_track_id, p.title as prev_title, p.lead_track_id as prev_track, p.released_on as prev_released,
         least(28, $1::date - r.released_on) as days,
         (select coalesce(sum(d.plays), 0)::int from analytics_track_daily d where d.track_id = r.lead_track_id and d.date < r.released_on + 28) as plays,
         (select sum(d.plays)::int from analytics_track_daily d where d.track_id = p.lead_track_id and d.date < p.released_on + least(28, $1::date - r.released_on)) as prev_plays
  from releases r join artists a on a.id = r.artist_id left join releases p on p.id = r.previous_release_id`;

export async function releasesView(r: Range): Promise<management.ReleasesView> {
  const rows = await db.query(
    `${RELEASE_SQL} where r.released_on >= $1::date - 90 and r.released_on <= $1::date and ($2::uuid[] is null or r.artist_id = any($2)) order by r.released_on desc`,
    [demoToday(), r.artistIds],
  );
  return {
    ...base(r),
    releases: rows.map((x) => ({ id: x.id, title: x.title, kind: x.kind, artist: x.artist, artistId: x.artist_id, releasedOn: x.released_on, days: x.days, plays: x.plays, prevTitle: x.prev_title, changePct: changePct(x.plays, x.prev_plays) })),
  };
}

export async function releaseDetail(id: string): Promise<management.ReleaseDetail> {
  const x = await db.one(`${RELEASE_SQL} where r.id = $2`, [demoToday(), id]);
  if (!x) throw new NotFoundException('Release not found');
  const [cur, prev, split, spotify, labelAvg, meta, shorts, alerts] = await Promise.all([
    db.query<{ day: number; plays: number }>(`select (date - $2::date) + 1 as day, sum(plays)::int as plays from analytics_track_daily where track_id = $1 and date < $2::date + 28 group by 1 order by 1`, [x.lead_track_id, x.released_on]),
    x.prev_track ? db.query<{ day: number; plays: number }>(`select (date - $2::date) + 1 as day, sum(plays)::int as plays from analytics_track_daily where track_id = $1 and date < $2::date + 28 group by 1 order by 1`, [x.prev_track, x.prev_released]) : [],
    db.query<{ channel: string; plays: number }>(`select channel, sum(plays)::int as plays from analytics_track_daily where track_id = $1 and date < $2::date + 28 group by 1 order by 2 desc`, [x.lead_track_id, x.released_on]),
    db.one<{ listeners: number; saves: number; shazams: number }>(
      `select coalesce(sum(listeners) filter (where channel = 'spotify'), 0)::int as listeners, coalesce(sum(saves), 0)::int as saves, coalesce(sum(shazams), 0)::int as shazams
       from analytics_track_daily where track_id = $1 and date < $2::date + 28`, [x.lead_track_id, x.released_on]),
    db.one<{ rate: number }>(`select round(100.0 * sum(d.saves) / nullif(sum(d.listeners), 0), 1) as rate from analytics_track_daily d join tracks t on t.id = d.track_id where d.channel = 'spotify' and d.date < t.released_on + 28`),
    db.one<{ playlists: { followers: number | null }[] }>(`select playlists from analytics_track_meta where track_id = $1 and channel = 'spotify'`, [x.lead_track_id]),
    db.one<{ views: number }>(
      `select coalesce(sum(d.views), 0)::int as views from videos v join analytics_video_daily d on d.video_id = v.id
       where v.track_id = $1 and v.kind = 'short' and d.date < $2::date + 28`, [x.lead_track_id, x.released_on]),
    computeAlerts(),
  ]);
  const points = Array.from({ length: 28 }, (_, i) => ({ day: i + 1, current: cur.find((c) => c.day === i + 1)?.plays ?? null, previous: prev.find((c) => c.day === i + 1)?.plays ?? null }));
  const lists = meta?.playlists ?? [];
  return {
    demoData: DEMO_DATA, source: SOURCE,
    release: { id: x.id, title: x.title, kind: x.kind, artist: x.artist, artistId: x.artist_id, releasedOn: x.released_on, days: x.days, trackId: x.lead_track_id, prevTitle: x.prev_title },
    kpis: {
      plays: { value: x.plays, changePct: changePct(x.plays, x.prev_plays) },
      saveRate: { value: pct(spotify?.saves ?? 0, spotify?.listeners ?? 0), labelAvg: labelAvg?.rate ?? null },
      playlistReach: { value: lists.reduce((s, p) => s + (p.followers ?? 0), 0), playlists: lists.length },
      shazams: { value: spotify?.shazams ?? 0 }, shortViews: { value: shorts?.views ?? 0 },
    },
    chart: { points, note: x.prev_title ? `Plays per day, first 28 days, against "${x.prev_title}"` : 'Plays per day, first 28 days' },
    split: split.map((s) => ({ channel: s.channel, label: LABEL[s.channel] ?? s.channel, plays: s.plays })),
    alert: alerts.find((a) => a.releaseId === id) ?? null,
  };
}

export async function songsView(r: Range, channel: string): Promise<management.SongsView> {
  return { ...base(r), channel, songs: await songs(r, channel, 50) };
}

async function trackRef(id: string) {
  const t = await db.one(`select t.id, t.title, a.name as artist, t.artist_id, t.released_on, t.duration_s from tracks t join artists a on a.id = t.artist_id where t.id = $1`, [id]);
  if (!t) throw new NotFoundException('Song not found');
  return { ref: { id: t.id, title: t.title, artist: t.artist, artistId: t.artist_id, releasedOn: t.released_on }, durationS: t.duration_s as number };
}

export async function songDetail(id: string, r: Range, channel: string): Promise<management.SongDetail> {
  const { ref } = await trackRef(id);
  const b = bounds(r);
  const sums = async (from: string, to: string) =>
    (await db.one<{ plays: number; listeners: number; saves: number; shazams: number; purchases: number }>(
      `select coalesce(sum(plays), 0)::int as plays, coalesce(sum(listeners), 0)::int as listeners, coalesce(sum(saves), 0)::int as saves,
              coalesce(sum(shazams), 0)::int as shazams, coalesce(sum(purchases), 0)::int as purchases
       from analytics_track_daily where track_id = $1 and channel = $2 and date between $3 and $4`, [id, channel, from, to]))!;
  const [cur, prev, daily, avg, meta] = await Promise.all([
    sums(b.from, b.to), b.prevFrom && b.prevTo ? sums(b.prevFrom, b.prevTo) : null,
    db.query<{ date: string; plays: number }>(`select date, plays from analytics_track_daily where track_id = $1 and channel = $2 and date between $3 and $4 order by 1`, [id, channel, b.from, b.to]),
    db.query<{ date: string; plays: number }>(
      `select d.date, round(avg(d.plays))::int as plays from analytics_track_daily d join tracks t on t.id = d.track_id
       where t.artist_id = $1 and d.channel = $2 and d.date between $3 and $4 group by 1`, [ref.artistId, channel, b.from, b.to]),
    db.one(`select sources, playlists, cities, retention, traffic from analytics_track_meta where track_id = $1 and channel = $2`, [id, channel]),
  ]);
  const k = (key: string, label: string, value: number, previous: number | null | undefined, sub: string | null = null) => ({ key, label, value, changePct: changePct(value, previous), sub });
  const lists = (meta?.playlists ?? []) as { name: string; kind: string; followers: number | null; added_on?: string }[];
  const kpis =
    channel === 'spotify'
      ? [k('streams', 'Streams', cur.plays, prev?.plays), k('listeners', 'Listeners', cur.listeners, prev?.listeners), k('saves', 'Saves', cur.saves, prev?.saves, `Save rate ${pct(cur.saves, cur.listeners)}%`),
         { key: 'playlist_reach', label: 'Playlist reach', value: lists.reduce((s, p) => s + (p.followers ?? 0), 0), changePct: null, sub: `${lists.length} playlists` }]
      : channel === 'apple_music'
        ? [k('plays', 'Plays', cur.plays, prev?.plays), k('listeners', 'Listeners', cur.listeners, prev?.listeners), k('shazams', 'Shazams', cur.shazams, prev?.shazams), k('purchases', 'Purchases', cur.purchases, prev?.purchases)]
        : [k('views', 'Views (official video)', cur.plays, prev?.plays), k('viewers', 'Viewers', cur.listeners, prev?.listeners)];
  const total = channel === 'apple_music' ? cur.shazams : cur.listeners;
  return {
    ...base(r), channel, track: ref, kpis,
    chart: {
      points: daily.map((d) => ({ date: d.date, label: fmt.dayMonth(d.date), track: d.plays, average: avg.find((a) => a.date === d.date)?.plays ?? null })),
      note: `${channel === 'spotify' ? 'Streams' : channel === 'apple_music' ? 'Plays' : 'Views'} per day against the average ${ref.artist} song`,
    },
    sources: (meta?.sources ?? []) as { label: string; sharePct: number }[],
    playlists: lists.map((p) => ({ name: p.name, kind: p.kind, followers: p.followers ?? null, since: p.added_on ?? null })),
    cities: ((meta?.cities ?? []) as { city: string; sharePct: number }[]).map((c) => ({ city: c.city, sharePct: c.sharePct, value: Math.round((total * c.sharePct) / 100) })),
    citiesLabel: channel === 'apple_music' ? 'Shazams by city' : 'Top listener cities (streaming data, not ticket buyers)',
    insights: null,
  };
}

export async function youtubeView(r: Range): Promise<management.YouTubeView> {
  const b = bounds(r);
  const rows = await db.query(
    `select v.id, v.title, v.kind, a.name as artist, v.duration_s, v.published_at,
            coalesce(sum(d.views) filter (where d.date between $1 and $2), 0)::int as views,
            sum(d.views) filter (where d.date between $3 and $4)::int as prev,
            coalesce(sum(d.watch_minutes) filter (where d.date between $1 and $2), 0)::int as minutes,
            sum(d.watch_minutes) filter (where d.date between $3 and $4)::int as prev_minutes,
            coalesce(sum(d.subscribers_gained) filter (where d.date between $1 and $2), 0)::int as subs,
            sum(d.subscribers_gained) filter (where d.date between $3 and $4)::int as prev_subs
     from videos v join artists a on a.id = v.artist_id left join analytics_video_daily d on d.video_id = v.id
     where ($5::uuid[] is null or v.artist_id = any($5))
     group by v.id, a.name order by views desc`,
    [b.from, b.to, b.prevFrom ?? '1900-01-01', b.prevTo ?? '1900-01-01', r.artistIds],
  );
  const sum = (f: (x: any) => number | null, kind?: string) => rows.filter((x) => !kind || x.kind === kind).reduce((s, x) => s + (f(x) ?? 0), 0);
  const views = sum((x) => x.views, 'video');
  const shorts = sum((x) => x.views, 'short');
  const minutes = sum((x) => x.minutes);
  const allViews = views + shorts;
  const prevOr = (n: number) => (b.prevFrom ? n : null);
  const top = rows[0];
  const topShort = rows.find((x) => x.kind === 'short');
  const facts = [
    top ? `"${top.title}" is the most watched: ${fmt.k(top.views)} views in the ${r.label.toLowerCase()}.` : '',
    shorts && allViews ? `Shorts are ${pct(shorts, allViews, 0)}% of all views.` : '',
    topShort && changePct(topShort.views, topShort.prev) != null ? `"${topShort.title}" is ${fmt.signed(changePct(topShort.views, topShort.prev)!, 0)} ${r.prevLabel}.` : '',
  ];
  return {
    ...base(r),
    kpis: [
      { key: 'views', label: 'Views', value: views, changePct: changePct(views, prevOr(sum((x) => x.prev, 'video'))), sub: 'Official videos' },
      { key: 'shorts', label: 'Shorts views', value: shorts, changePct: changePct(shorts, prevOr(sum((x) => x.prev, 'short'))), sub: null },
      { key: 'watch_hours', label: 'Watch time (hours)', value: Math.round(minutes / 60), changePct: changePct(minutes, prevOr(sum((x) => x.prev_minutes))), sub: null },
      { key: 'avg_view_s', label: 'Average view (seconds)', value: allViews ? Math.round((minutes * 60) / allViews) : 0, changePct: null, sub: null },
      { key: 'subscribers', label: 'Subscribers gained', value: sum((x) => x.subs), changePct: changePct(sum((x) => x.subs), prevOr(sum((x) => x.prev_subs))), sub: null },
    ],
    videos: rows.map((x) => ({ id: x.id, title: x.title, kind: x.kind, artist: x.artist, durationSec: x.duration_s, publishedAt: x.published_at.toISOString(), views: x.views, changePct: changePct(x.views, x.prev) })),
    insights: await phraseFacts(facts),
  };
}

export async function videoDetail(id: string, r: Range): Promise<management.VideoDetail> {
  const v = await db.one(`select v.id, v.title, v.kind, a.name as artist, v.duration_s, v.published_at, v.track_id from videos v join artists a on a.id = v.artist_id where v.id = $1`, [id]);
  if (!v) throw new NotFoundException('Video not found');
  const b = bounds(r);
  const [daily, meta] = await Promise.all([
    db.query<{ date: string; views: number; watch_minutes: number }>(`select date, views, watch_minutes from analytics_video_daily where video_id = $1 and date between $2 and $3 order by 1`, [id, b.from, b.to]),
    v.track_id ? db.one(`select retention, traffic from analytics_track_meta where track_id = $1 and channel = 'youtube'`, [v.track_id]) : null,
  ]);
  const views = daily.reduce((s, d) => s + d.views, 0);
  const minutes = daily.reduce((s, d) => s + d.watch_minutes, 0);
  return {
    ...base(r),
    video: { id: v.id, title: v.title, kind: v.kind, artist: v.artist, durationSec: v.duration_s, publishedAt: v.published_at.toISOString(), views, watchMinutes: minutes, avgViewSec: views ? Math.round((minutes * 60) / views) : null, trackId: v.track_id },
    chart: { points: daily.map((d) => ({ date: d.date, label: fmt.dayMonth(d.date), views: d.views })), note: 'Views per day' },
    retention: (meta?.retention ?? []) as { label: string; pct: number }[], traffic: (meta?.traffic ?? []) as { label: string; sharePct: number }[],
  };
}

export async function songAllChannels(id: string): Promise<management.SongAllChannels> {
  const { ref } = await trackRef(id);
  const last = lastDataDay();
  const from = diffDays(last, ref.releasedOn) > 27 ? addDays(last, -27) : ref.releasedOn;
  const [ch, shorts, meta, shazamCity, followers, lastPush, alerts, labelAvg] = await Promise.all([
    db.query<{ channel: string; plays: number; listeners: number; saves: number; shazams: number; last7: number; prev7: number }>(
      `select channel, sum(plays)::int as plays, sum(listeners)::int as listeners, sum(saves)::int as saves, sum(shazams)::int as shazams,
              coalesce(sum(plays) filter (where date > $2::date - 7), 0)::int as last7,
              coalesce(sum(plays) filter (where date <= $2::date - 7 and date > $2::date - 14), 0)::int as prev7
       from analytics_track_daily where track_id = $1 group by 1`, [id, last]),
    db.one<{ views: number; last7: number; prev7: number; title: string | null }>(
      `select coalesce(sum(d.views), 0)::int as views, coalesce(sum(d.views) filter (where d.date > $2::date - 7), 0)::int as last7,
              coalesce(sum(d.views) filter (where d.date <= $2::date - 7 and d.date > $2::date - 14), 0)::int as prev7, max(v.title) as title
       from videos v join analytics_video_daily d on d.video_id = v.id where v.track_id = $1 and v.kind = 'short'`, [id, last]),
    db.one(`select retention from analytics_track_meta where track_id = $1 and channel = 'youtube'`, [id]),
    db.one(`select cities from analytics_track_meta where track_id = $1 and channel = 'apple_music'`, [id]),
    db.one<{ n: number }>(`select count(*)::int as n from follows where artist_id = $1`, [ref.artistId]),
    db.one<{ sent_at: Date }>(
      `select sent_at from campaigns where artist_id = $1 and type = 'push' and status = 'sent' and not is_test and sent_at >= $2::date::timestamp at time zone 'Europe/Bucharest' order by sent_at desc limit 1`,
      [ref.artistId, ref.releasedOn]),
    computeAlerts(),
    db.one<{ rate: number }>(`select round(100.0 * sum(d.saves) / nullif(sum(d.listeners), 0), 1) as rate from analytics_track_daily d join tracks t on t.id = d.track_id where d.channel = 'spotify' and d.date < t.released_on + 28`),
  ]);
  const c = (name: string) => ch.find((x) => x.channel === name) ?? { channel: name, plays: 0, listeners: 0, saves: 0, shazams: 0, last7: 0, prev7: 0 };
  const sp = c('spotify');
  const yt = c('youtube');
  const am = c('apple_music');
  const saveRate = pct(sp.saves, sp.listeners);
  const at30 = ((meta?.retention ?? []) as { label: string; pct: number }[]).find((x) => x.label === '0:30')?.pct ?? null;
  const topCity = ((shazamCity?.cities ?? []) as { city: string; sharePct: number }[]).sort((a, b) => b.sharePct - a.sharePct)[0]?.city ?? null;

  const daily = await db.query<{ date: string; channel: string; plays: number }>(`select date, channel, plays from analytics_track_daily where track_id = $1 and date between $2 and $3`, [id, from, last]);
  const shortDaily = await db.query<{ date: string; views: number }>(
    `select d.date, sum(d.views)::int as views from videos v join analytics_video_daily d on d.video_id = v.id where v.track_id = $1 and v.kind = 'short' and d.date between $2 and $3 group by 1`, [id, from, last]);
  const bars: management.SongAllChannels['bars'] = [];
  for (let d = from; d <= last; d = addDays(d, 2)) {
    const to = addDays(d, 1);
    const sum = (name: string) => daily.filter((x) => x.channel === name && x.date >= d && x.date <= to).reduce((s, x) => s + x.plays, 0);
    bars.push({ label: fmt.dayMonth(d), from: d, spotify: sum('spotify'), youtube: sum('youtube') + shortDaily.filter((x) => x.date >= d && x.date <= to).reduce((s, x) => s + x.views, 0), apple_music: sum('apple_music') });
  }
  const alert = alerts.find((a) => a.rule === 'release_no_push' && a.artistId === ref.artistId && (a.metrics as { release?: string }).release === ref.title) ?? null;
  const spTrend = changePct(sp.last7, sp.prev7);
  const shTrend = shorts ? changePct(shorts.last7, shorts.prev7) : null;
  const facts = [
    shorts?.views && spTrend != null && shTrend != null
      ? `Over the last 7 days Shorts views are ${fmt.signed(shTrend)} and Spotify streams ${fmt.signed(spTrend)} against the 7 days before: a correlation, not proof.`
      : spTrend != null ? `Spotify streams are ${fmt.signed(spTrend)} over the last 7 days against the 7 days before.` : '',
    labelAvg?.rate != null ? `The Spotify save rate is ${saveRate}%, against a label average of ${labelAvg.rate}%.` : '',
    alert ? `${fmt.n(followers?.n ?? 0)} fans follow ${ref.artist} in the Fan app and have not been told about this release.` : '',
  ];
  return {
    demoData: DEMO_DATA, source: SOURCE, track: ref,
    kpis: {
      total: sp.plays + yt.plays + am.plays + (shorts?.views ?? 0), spotify: { plays: sp.plays, saveRate },
      youtube: { video: yt.plays, shorts: shorts?.views ?? 0, at30 }, apple: { plays: am.plays, changePct: changePct(am.last7, am.prev7) },
      shazams: { value: am.shazams + sp.shazams, topCity },
    },
    bars, bucketDays: 2,
    table: [
      { channel: 'spotify', label: 'Spotify', plays: sp.plays, listeners: sp.listeners, engagement: `Save rate ${saveRate}%`, trendPct: spTrend },
      { channel: 'youtube', label: 'YouTube · official video', plays: yt.plays, listeners: yt.listeners, engagement: at30 != null ? `${at30}% still watching at 0:30` : '', trendPct: changePct(yt.last7, yt.prev7) },
      { channel: 'youtube_shorts', label: 'YouTube · Shorts', plays: shorts?.views ?? 0, listeners: null, engagement: shorts?.title ?? '', trendPct: shTrend },
      { channel: 'apple_music', label: 'Apple Music', plays: am.plays, listeners: am.listeners, engagement: `${fmt.n(am.shazams)} Shazams`, trendPct: changePct(am.last7, am.prev7) },
    ],
    fanApp: { announced: !alert && Boolean(lastPush), followers: followers?.n ?? 0, lastPush: lastPush?.sent_at.toISOString() ?? null, alert },
    insights: await phraseFacts(facts),
  };
}
