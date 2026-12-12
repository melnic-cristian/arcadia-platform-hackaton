import { NotFoundException } from '@nestjs/common';
import { addDays, demoNow, diffDays, lastDataDay } from '../core/clock';
import { db } from '../core/db';
import { artist, common } from '../contracts';
import { phraseFacts } from '../management/ai';
import { changePct, DEMO_DATA, fmt, pct, TZ } from '../management/filters';
import { momentsNone } from './footage-slot';
import * as news from './news';
import * as schedule from './schedule';

// The same daily tables and the same sums Management reads, scoped to one artist. No money, no fan data.
const ARTIST_VOICE = `You write short, plain notes for a musician about their own numbers, inside their label's artist app. You receive facts computed from the data. Rewrite them as short bullets: one bullet per fact, same order, each under 25 words. Address the artist as "you". Keep every number exactly as written and add no new numbers or facts. When two platforms move together, say it is a correlation, not proof. City data is streaming listeners only. Never mention money, ticket revenue, fan tiers, Fan app followers or campaigns. No hype words.`;
const SOURCE = 'Spotify for Artists, YouTube Analytics and Apple Music for Artists, synced daily at 06:00';
const STREAMING = ['spotify', 'youtube', 'apple_music'];
const LABEL: Record<string, string> = { all: 'All channels', spotify: 'Spotify', youtube: 'YouTube', apple_music: 'Apple Music', shazam: 'Shazam' };
const SRC: Record<string, string> = { all: 'All channels', spotify: 'Spotify for Artists', youtube: 'YouTube Analytics', apple_music: 'Apple Music for Artists', shazam: 'Shazam' };
const f = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);

function window28() {
  const to = lastDataDay();
  return { from: addDays(to, -27), to, prevFrom: addDays(to, -55), prevTo: addDays(to, -28) };
}
const metric = (value: number, previous: number | null | undefined, source: string): common.Metric => ({
  value, change: changePct(value, previous), changeWindow: '28d', source, demo: DEMO_DATA, at: `${lastDataDay()}T04:00:00.000Z`,
});

async function channelSums(artistId: string) {
  const w = window28();
  const rows = await db.query<{ channel: string; cur: number; prev: number; l_now: number | null; l_before: number | null }>(
    `select channel, coalesce(sum(plays) filter (where date between $2 and $3), 0)::bigint as cur, coalesce(sum(plays) filter (where date between $4 and $5), 0)::bigint as prev,
            max(listeners) filter (where date = $3::date) as l_now, max(listeners) filter (where date = $3::date - 28) as l_before
     from analytics_channel_daily where artist_id = $1 and date between $4 and $3 group by 1`, [artistId, w.from, w.to, w.prevFrom, w.prevTo]);
  const get = (c: string) => { const r = rows.find((x) => x.channel === c); return { cur: Number(r?.cur ?? 0), prev: Number(r?.prev ?? 0), lNow: r?.l_now ?? null, lBefore: r?.l_before ?? null }; };
  const all = STREAMING.map(get).reduce((s, x) => ({ cur: s.cur + x.cur, prev: s.prev + x.prev }), { cur: 0, prev: 0 });
  return { get, all, any: rows.length > 0 };
}

async function homeKpis(artistId: string) {
  const [s, a] = await Promise.all([channelSums(artistId), db.one<{ monthly_listeners: number | null }>(`select monthly_listeners from artists where id = $1`, [artistId])]);
  const sp = s.get('spotify');
  const kpis = [
    { key: 'monthly_listeners', label: 'Monthly listeners', metric: metric(a?.monthly_listeners ?? 0, sp.lNow && sp.lBefore ? Math.round(((a?.monthly_listeners ?? 0) * sp.lBefore) / sp.lNow) : null, SRC.spotify) },
    { key: 'streams_28d', label: 'Streams, 28 days', metric: metric(s.all.cur, s.all.prev, SRC.all) },
    { key: 'youtube_views_28d', label: 'YouTube views, 28 days', metric: metric(s.get('youtube').cur, s.get('youtube').prev, SRC.youtube) },
    { key: 'shazams_28d', label: 'Shazams, 28 days', metric: metric(s.get('shazam').cur, s.get('shazam').prev, SRC.shazam) },
  ];
  return { kpis, sums: s };
}

/** Twelve full weeks ending on the last data day: you against the average roster artist. */
async function weekly(artistId: string, channels: string[]): Promise<artist.ArtistPerformance['weekly']> {
  const to = lastDataDay();
  const rows = await db.query<{ w: number; you: number; average: number }>(
    `select (($1::date - d.date) / 7)::int as w, coalesce(sum(d.plays) filter (where d.artist_id = $2), 0)::bigint as you,
            round(sum(d.plays)::numeric / nullif(count(distinct d.artist_id), 0))::bigint as average
     from analytics_channel_daily d join artists a on a.id = d.artist_id
     where d.channel = any($3::text[]) and d.date > $1::date - 84 and d.date <= $1::date and (a.status = 'roster' or a.id = $2) group by 1 order by 1 desc`,
    [to, artistId, channels]);
  return rows.map((r) => {
    const from = addDays(to, -(r.w * 7 + 6));
    return { week: fmt.dayMonth(from), from, you: Number(r.you), average: Number(r.average) };
  });
}

async function topSongs(artistId: string, channels: string[], limit: number) {
  const w = window28();
  const rows = await db.query(
    `select t.id, t.title, t.released_on, coalesce(sum(d.plays) filter (where d.date between $2 and $3), 0)::int as plays,
            sum(d.plays) filter (where d.date between $4 and $5)::int as prev,
            coalesce(sum(d.plays) filter (where d.date > $3::date - 7), 0)::int as last7, coalesce(sum(d.plays) filter (where d.date <= $3::date - 7 and d.date > $3::date - 14), 0)::int as prev7
     from tracks t left join analytics_track_daily d on d.track_id = t.id and d.channel = any($6::text[])
     where t.artist_id = $1 group by t.id order by plays desc, t.released_on desc limit $7`, [artistId, w.from, w.to, w.prevFrom, w.prevTo, channels, limit]);
  return rows.map((x) => ({
    trackId: x.id as string, title: x.title as string, releasedOn: x.released_on as string, releasedLabel: `Released ${fmt.dayMonth(x.released_on)} ${String(x.released_on).slice(0, 4)}`,
    plays: x.plays as number, changePct: changePct(x.plays, x.prev), weekPct: changePct(x.last7, x.prev7),
  }));
}

function weekNote(weeks: artist.ArtistPerformance['weekly']): string | null {
  if (weeks.length < 2) return null;
  const best = weeks.reduce((b, x) => (x.you > b.you ? x : b));
  return `Best week: ${fmt.k(best.you)} plays in the week of ${best.week}.`;
}

export async function home(artistId: string): Promise<artist.ArtistHome> {
  const a = await db.one(`select name, status from artists where id = $1`, [artistId]);
  if (!a) throw new NotFoundException('Artist not found');
  const now = demoNow();
  const hour = Number(f(now, { hour: 'numeric', hourCycle: 'h23' }));
  const [{ kpis, sums }, up, items, steps, conn] = await Promise.all([
    homeKpis(artistId), schedule.upcoming(artistId, 3), news.list(artistId, 'all'),
    db.query<{ step: string; status: string }>(`select step, status from artist_onboarding_steps where artist_id = $1`, [artistId]),
    db.query<{ platform: string; status: string }>(`select platform, status from artist_platform_connections where artist_id = $1`, [artistId]),
  ]);
  const firstDay = a.status === 'onboarding' || !sums.any;
  const base = {
    greeting: `Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${String(a.name).split(' ')[0]}`,
    dateLabel: `${f(now, { weekday: 'long' })} ${f(now, { day: 'numeric' })} ${f(now, { month: 'long' })}`,
    firstDay, nextShow: up.next, upcoming: up.items, news: items.items.slice(0, 2), footage: await momentsNone(artistId),
  };
  if (firstDay) {
    const done = (s: string) => steps.find((x) => x.step === s)?.status === 'done';
    const on = (p: string) => conn.find((x) => x.platform === p)?.status === 'connected';
    return {
      ...base, highlight: null, kpis: [], trend: { weeks: [], annotation: null },
      checklist: [
        { label: 'Create your account', done: true }, { label: 'Connect Spotify for Artists', done: on('spotify_for_artists') || done('streaming_data') },
        { label: 'Connect YouTube', done: on('youtube') }, { label: 'Your manager sets up your Fan app page', done: done('fan_app_page') },
        { label: 'Your first show is added to the calendar', done: done('first_event') || up.items.length > 0 },
      ],
    };
  }
  const [weeks, songs] = await Promise.all([weekly(artistId, STREAMING), topSongs(artistId, STREAMING, 5)]);
  const mover = songs.filter((s) => s.weekPct != null && s.weekPct > 0).sort((x, y) => y.weekPct! - x.weekPct!)[0];
  return {
    ...base, kpis, trend: { weeks, annotation: weekNote(weeks) }, checklist: null,
    highlight: mover
      ? { title: `"${mover.title}" is up ${fmt.signed(mover.weekPct!).replace('+', '')} this week`, body: `${fmt.n(mover.plays)} plays across Spotify, YouTube and Apple Music in the last 28 days.`, trackId: mover.trackId }
      : null,
  };
}

export async function performance(artistId: string, q: artist.PerformanceQuery): Promise<artist.ArtistPerformance> {
  const w = window28();
  const channels = q.channel === 'all' ? STREAMING : [q.channel];
  const cityChannel = q.channel === 'apple_music' ? 'apple_music' : 'spotify';
  const [{ kpis: homeK, sums }, weeks, songs, cities, extra] = await Promise.all([
    homeKpis(artistId), weekly(artistId, channels), topSongs(artistId, channels, 5),
    db.query<{ city: string; share_pct: number; listeners: number }>(`select city, share_pct, listeners from analytics_artist_cities where artist_id = $1 and channel = $2 order by rank limit 7`, [artistId, cityChannel]),
    db.one<{ saves: number; saves_prev: number; shazams: number; shazams_prev: number; subs: number; subs_prev: number }>(
      `select (select coalesce(sum(d.saves) filter (where d.date between $2 and $3), 0)::int from analytics_track_daily d join tracks t on t.id = d.track_id where t.artist_id = $1 and d.channel = 'spotify') as saves,
              (select coalesce(sum(d.saves) filter (where d.date between $4 and $5), 0)::int from analytics_track_daily d join tracks t on t.id = d.track_id where t.artist_id = $1 and d.channel = 'spotify') as saves_prev,
              (select coalesce(sum(d.shazams) filter (where d.date between $2 and $3), 0)::int from analytics_track_daily d join tracks t on t.id = d.track_id where t.artist_id = $1 and d.channel = 'apple_music') as shazams,
              (select coalesce(sum(d.shazams) filter (where d.date between $4 and $5), 0)::int from analytics_track_daily d join tracks t on t.id = d.track_id where t.artist_id = $1 and d.channel = 'apple_music') as shazams_prev,
              (select coalesce(sum(d.subscribers_gained) filter (where d.date between $2 and $3), 0)::int from analytics_video_daily d join videos v on v.id = d.video_id where v.artist_id = $1) as subs,
              (select coalesce(sum(d.subscribers_gained) filter (where d.date between $4 and $5), 0)::int from analytics_video_daily d join videos v on v.id = d.video_id where v.artist_id = $1) as subs_prev`,
      [artistId, w.from, w.to, w.prevFrom, w.prevTo]),
  ]);
  const c = sums.get(q.channel);
  const kpis =
    q.channel === 'all' ? homeK
      : q.channel === 'spotify' ? [{ key: 'streams', label: 'Streams, 28 days', metric: metric(c.cur, c.prev, SRC.spotify) }, homeK[0], { key: 'saves', label: 'Saves, 28 days', metric: metric(extra!.saves, extra!.saves_prev, SRC.spotify) }]
        : q.channel === 'apple_music' ? [{ key: 'plays', label: 'Plays, 28 days', metric: metric(c.cur, c.prev, SRC.apple_music) }, { key: 'shazams', label: 'Shazams, 28 days', metric: metric(extra!.shazams, extra!.shazams_prev, SRC.apple_music) }]
          : [{ key: 'views', label: 'Views, 28 days', metric: metric(c.cur, c.prev, SRC.youtube) }, { key: 'subscribers', label: 'New subscribers, 28 days', metric: metric(extra!.subs, extra!.subs_prev, SRC.youtube) }];
  const total = STREAMING.reduce((s, x) => s + sums.get(x).cur, 0);
  const share = STREAMING.map((x) => ({ channel: x, label: LABEL[x], sharePct: pct(sums.get(x).cur, total) })).sort((x, y) => y.sharePct - x.sharePct);
  const cur = q.channel === 'all' ? sums.all : c;
  const change = changePct(cur.cur, cur.prev);
  const noun = q.channel === 'youtube' ? 'views' : q.channel === 'apple_music' ? 'plays' : q.channel === 'spotify' ? 'streams' : 'plays';
  const top = songs[0];
  const moved = STREAMING.map((x) => ({ x, ch: changePct(sums.get(x).cur, sums.get(x).prev) })).filter((m) => m.ch != null);
  const up = moved.filter((m) => m.ch! > 3);
  const facts = [
    change != null ? `Your ${q.channel === 'all' ? 'plays across all channels' : `${LABEL[q.channel]} ${noun}`} were ${fmt.n(cur.cur)} in the last 28 days, ${fmt.signed(change)} against the 28 days before.` : '',
    top && top.plays ? `"${top.title}" is your most played song: ${fmt.n(top.plays)} ${noun}${top.changePct != null ? `, ${fmt.signed(top.changePct)}` : ''}.` : '',
    q.channel === 'all' && up.length >= 2 ? `${up.map((m) => `${LABEL[m.x]} ${fmt.signed(m.ch!)}`).join(' and ')} rose in the same 28 days: a correlation, not proof.` : '',
    cities[0] ? `${cities[0].city} is your largest listener city on ${LABEL[cityChannel]}: ${Number(cities[0].share_pct)}% of listeners (streaming data).` : '',
  ];
  return {
    channel: q.channel, channelLabel: LABEL[q.channel], periodLabel: `Last 28 days · ${fmt.dayMonth(w.from)} – ${fmt.dayMonth(w.to)}`, kpis,
    callout: change != null ? { title: `${fmt.signed(change)} ${noun} against the 28 days before`, body: top && top.plays ? `"${top.title}" leads with ${fmt.k(top.plays)} ${noun}.` : `${fmt.n(cur.cur)} ${noun} in total.` } : null,
    weekly: weeks, weeklyAnnotation: weekNote(weeks),
    topSongs: songs.map(({ trackId, title, releasedLabel, plays, changePct: ch }) => ({ trackId, title, releasedLabel, plays, changePct: ch })),
    topCities: cities.map((x) => ({ city: x.city, sharePct: Number(x.share_pct), listeners: x.listeners })),
    citiesSource: `Listeners by city from ${SRC[cityChannel]}. Streaming data: it does not say where ticket buyers live.`,
    channelShare: share, whatChanged: await phraseFacts(facts, { system: ARTIST_VOICE }), source: SOURCE, demoData: DEMO_DATA,
  };
}

export async function song(artistId: string, trackId: string): Promise<artist.ArtistSong> {
  // Someone else's song is "not found", not "forbidden".
  const t = await db.one(`select t.id, t.title, t.released_on from tracks t where t.id = $1 and t.artist_id = $2`, [trackId, artistId]);
  if (!t) throw new NotFoundException('Song not found');
  const w = window28();
  const from = t.released_on > w.from ? t.released_on : w.from;
  const [sums, daily, meta, prevRel, shorts] = await Promise.all([
    db.query<{ channel: string; plays: number; prev: number; listeners: number; saves: number; shazams: number; shazams_prev: number; last7: number; prev7: number }>(
      `select channel, coalesce(sum(plays) filter (where date between $2 and $3), 0)::int as plays, sum(plays) filter (where date between $4 and $5)::int as prev,
              coalesce(sum(listeners) filter (where date between $2 and $3), 0)::int as listeners, coalesce(sum(saves) filter (where date between $2 and $3), 0)::int as saves,
              coalesce(sum(shazams) filter (where date between $2 and $3), 0)::int as shazams, sum(shazams) filter (where date between $4 and $5)::int as shazams_prev,
              coalesce(sum(plays) filter (where date > $3::date - 7), 0)::int as last7, coalesce(sum(plays) filter (where date <= $3::date - 7 and date > $3::date - 14), 0)::int as prev7
       from analytics_track_daily where track_id = $1 group by 1`, [trackId, w.from, w.to, w.prevFrom, w.prevTo]),
    db.query<{ date: string; plays: number }>(`select date, sum(plays)::int as plays from analytics_track_daily where track_id = $1 and date between $2 and $3 group by 1 order by 1`, [trackId, from, w.to]),
    db.query<{ channel: string; sources: any[]; playlists: any[]; cities: any[] }>(`select channel, sources, playlists, cities from analytics_track_meta where track_id = $1`, [trackId]),
    db.one<{ id: string; title: string; released_on: string }>(
      `select p.id, p.title, p.released_on from tracks p where p.artist_id = $1 and p.released_on < $2::date order by p.released_on desc limit 1`, [artistId, t.released_on]),
    db.one<{ last7: number; prev7: number }>(
      `select coalesce(sum(d.views) filter (where d.date > $2::date - 7), 0)::int as last7, coalesce(sum(d.views) filter (where d.date <= $2::date - 7 and d.date > $2::date - 14), 0)::int as prev7
       from videos v join analytics_video_daily d on d.video_id = v.id where v.track_id = $1 and v.kind = 'short'`, [trackId, w.to]),
  ]);
  const ch = (name: string) => sums.find((x) => x.channel === name) ?? { channel: name, plays: 0, prev: null as number | null, listeners: 0, saves: 0, shazams: 0, shazams_prev: null as number | null, last7: 0, prev7: 0 };
  const sp = ch('spotify');
  const yt = ch('youtube');
  const am = ch('apple_music');
  const all = sums.filter((x) => STREAMING.includes(x.channel));
  const plays = all.reduce((s, x) => s + x.plays, 0);
  const prev = all.some((x) => x.prev != null) ? all.reduce((s, x) => s + (x.prev ?? 0), 0) : null;
  // The previous release at the same number of days after it came out.
  const offset = diffDays(from, t.released_on);
  const before = prevRel
    ? await db.query<{ n: number; plays: number }>(
      `select (date - $2::date)::int as n, sum(plays)::int as plays from analytics_track_daily where track_id = $1 and date between $2::date + $3::int and $2::date + $4::int group by 1`,
      [prevRel.id, prevRel.released_on, offset, offset + daily.length - 1])
    : [];
  const best = daily.length ? daily.reduce((b, x) => (x.plays > b.plays ? x : b)) : null;
  const m = (name: string) => meta.find((x) => x.channel === name);
  const lists = (m('spotify')?.playlists ?? []) as { name: string; kind: string; followers: number | null; added_on?: string }[];
  const saveRate = pct(sp.saves, sp.listeners);
  const spTrend = changePct(sp.last7, sp.prev7);
  const shTrend = shorts && shorts.prev7 ? changePct(shorts.last7, shorts.prev7) : null;
  const topList = [...lists].sort((x, y) => (y.followers ?? 0) - (x.followers ?? 0))[0];
  const facts = [
    prev != null ? `"${t.title}" had ${fmt.n(plays)} plays in the last 28 days, ${fmt.signed(changePct(plays, prev) ?? 0)} against the 28 days before.` : `"${t.title}" has ${fmt.n(plays)} plays since it came out on ${fmt.dayMonth(t.released_on)}.`,
    shTrend != null && spTrend != null
      ? `Over the last 7 days YouTube Shorts views are ${fmt.signed(shTrend)} and Spotify streams ${fmt.signed(spTrend)} against the 7 days before: a correlation, not proof.`
      : spTrend != null ? `Spotify streams are ${fmt.signed(spTrend)} over the last 7 days against the 7 days before.` : '',
    sp.listeners ? `${saveRate}% of Spotify listeners saved the song${topList ? `; the largest playlist carrying it is ${topList.name}` : ''}.` : '',
  ];
  return {
    trackId: t.id, title: t.title, subtitle: `Single · released ${fmt.dayMonth(t.released_on)} ${String(t.released_on).slice(0, 4)}`,
    kpis: [
      { key: 'plays', label: 'Plays, 28 days', metric: metric(plays, prev, SRC.all) },
      { key: 'saves', label: 'Spotify saves', metric: metric(sp.saves, null, SRC.spotify), sub: `Save rate ${saveRate}%` },
      { key: 'youtube_views', label: 'YouTube views', metric: metric(yt.plays, yt.prev, SRC.youtube) },
      { key: 'shazams', label: 'Shazams', metric: metric(am.shazams, am.shazams_prev, SRC.shazam) },
    ],
    daily: daily.map((d) => ({ day: d.date, label: fmt.dayMonth(d.date), plays: d.plays, previousRelease: before.find((x) => x.n === diffDays(d.date, t.released_on))?.plays ?? null })),
    previousReleaseTitle: prevRel && before.length ? prevRel.title : null,
    annotation: best ? `Best day: ${fmt.n(best.plays)} plays on ${fmt.dayMonth(best.date)}.` : null,
    spotifySources: ((m('spotify')?.sources ?? []) as { label: string; sharePct: number }[]).map((x) => ({ label: x.label, sharePct: x.sharePct })),
    playlists: lists.map((p) => ({ name: p.name, kind: p.kind, detail: [p.followers ? `${fmt.k(p.followers)} followers` : '', p.added_on ? `added ${fmt.dayMonth(p.added_on)}` : ''].filter(Boolean).join(' · ') })),
    shazamCities: ((m('apple_music')?.cities ?? []) as { city: string; sharePct: number }[]).map((x) => ({ city: x.city, count: Math.round((am.shazams * x.sharePct) / 100), changePct: null })),
    // There is no official TikTok data route for a signed artist's sounds in this build.
    tiktok: null,
    whatTheNumbersSay: await phraseFacts(facts, { system: ARTIST_VOICE }), source: SOURCE, demoData: DEMO_DATA,
  };
}
