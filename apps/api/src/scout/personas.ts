import { addDays } from '../core/clock';
import type { Q } from '../core/db';
import { hash01, seedId } from '../core/ids';

// The eight demo personas and the signed roster artist (SEED §12). All fictional, all labelled "Demo data".
// The seed writes them; demo reset uses restoreState() to put the pipeline back.

export const prospectId = (key: string): string => seedId('prospect-' + key);
const SCOUT_USER = seedId('user-scout');
const LAST_DAY = '2026-12-11';
const at = (day: string, time = '10:00'): string => `${day}T${time}:00+02:00`;

type Anchors = [daysBefore: number, value: number][];
interface Persona {
  key: string; pseudonym: string; initials: string; kind: 'solo' | 'band'; genre: string; city: string; country: string; region: string;
  firstRelease: string; distributor: string; stage: string | null; stageSince: string | null; watch: boolean; trackedSince: string; headline: string;
  metrics: Record<string, Anchors>; likesPerView: number;
  releases: [title: string, kind: string, tracks: number, releasedOn: string, plays: number, growthPct: number | null][];
  log: [day: string, kind: string, method: string | null, note: string | null, meta?: Record<string, unknown>][];
  contacts: [kind: string, display: string, source: string, confidence: string][];
  addedVia?: string;
}

const three = (a: number, b: number, c: number): Anchors => [[0, a], [30, b], [90, c]];

export const PERSONAS: Persona[] = [
  {
    key: 'lumen', pseudonym: 'Lumen Drift', initials: 'LD', kind: 'band', genre: 'Indie electronic', city: 'Chișinău', country: 'MD', region: 'MD',
    firstRelease: '2025-03-14', distributor: 'DistroKid', stage: 'negotiating', stageSince: '2026-12-11', watch: true, trackedSince: '2026-09-07',
    headline: 'Sound used in 41K TikToks, 4 releases in 6 months',
    metrics: {
      spotify_followers: [[0, 18400], [23, 12100], [30, 11220], [90, 7600], [95, 7450]],
      spotify_monthly_listeners: [[0, 84200], [23, 52000], [30, 49240], [90, 30000]],
      tiktok_sound_uses: [[0, 41000], [23, 13000], [30, 10000], [90, 3100]],
      youtube_subscribers: three(9800, 8030, 6900), instagram_followers: three(26000, 22030, 19000),
    },
    likesPerView: 6.8,
    releases: [['Neon Prut', 'single', 1, '2026-11-02', 1120000, 210], ['Glass Hours', 'single', 1, '2026-10-05', 312000, 12], ['Low Tide', 'ep', 4, '2026-08-24', 508000, 4], ['Kiosk', 'single', 1, '2026-07-12', 146000, 2]],
    log: [
      ['2026-12-02', 'added', null, 'Added from Discover'], ['2026-12-06', 'outreach', 'youtube_business_email', null],
      ['2026-12-08', 'note', null, 'Replied within a day, open to a label deal.'], ['2026-12-09', 'note', null, 'Call with the artist and their manager. Terms sent by email.'],
      ['2026-12-11', 'stage', null, null, { stageFrom: 'contacted', stageTo: 'negotiating' }],
    ],
    contacts: [
      ['youtube_business_email', 'b•••••g@lumendrift.ro', 'YouTube channel About page', 'high'], ['instagram_dm', '@lumen.drift', 'Instagram profile', 'medium'],
      ['linktree_form', 'linktr.ee/lumendrift', 'Link in bio', 'medium'],
    ],
  },
  {
    key: 'ilinca', pseudonym: 'Ilinca Sava', initials: 'IS', kind: 'solo', genre: 'Pop', city: 'Iași', country: 'RO', region: 'RO',
    firstRelease: '2024-05-10', distributor: 'Amuse', stage: 'contacted', stageSince: '2026-12-08', watch: true, trackedSince: '2026-09-07',
    headline: 'YouTube subscribers up 38%; comments ask for a tour',
    metrics: {
      youtube_subscribers: [[0, 62000], [1, 57900], [30, 44930], [90, 41900]], spotify_followers: [[0, 14600], [1, 12500], [30, 12070], [90, 9860]],
      spotify_monthly_listeners: three(61500, 52100, 44000), tiktok_sound_uses: [[0, 6200], [30, 5100]], instagram_followers: three(48000, 44400, 41000),
    },
    likesPerView: 7.4,
    releases: [['Ploaie de mai', 'single', 1, '2026-11-20', 640000, 44], ['Fereastra', 'single', 1, '2026-09-04', 410000, 9], ['Iarna mică', 'single', 1, '2026-07-01', 290000, 3]],
    log: [['2026-12-04', 'added', null, 'Added from Discover'], ['2026-12-08', 'outreach', 'youtube_business_email', 'No reply yet']],
    contacts: [['youtube_business_email', 'i•••••a@gmail.com', 'YouTube channel About page', 'high'], ['instagram_dm', '@ilinca.sava', 'Instagram profile', 'medium']],
  },
  {
    key: 'norva', pseudonym: 'NORVA', initials: 'NO', kind: 'solo', genre: 'Hip-hop', city: 'București', country: 'RO', region: 'RO',
    firstRelease: '2024-09-20', distributor: 'TuneCore', stage: 'discovered', stageSince: '2026-12-02', watch: true, trackedSince: '2026-09-07',
    headline: 'Growing on Spotify, YouTube and TikTok at once',
    metrics: {
      spotify_followers: three(22000, 17050, 13660), spotify_monthly_listeners: three(70300, 55200, 44100), youtube_subscribers: three(15000, 12100, 10200),
      tiktok_sound_uses: three(9000, 6670, 5100), instagram_followers: three(31000, 27700, 25100),
    },
    likesPerView: 5.5,
    releases: [['Blocul 7', 'single', 1, '2026-11-13', 530000, 31], ['Sens unic', 'single', 1, '2026-08-21', 380000, 6]],
    log: [['2026-12-02', 'added', null, 'Added from Discover']],
    contacts: [['instagram_dm', '@norva.ro', 'Instagram profile', 'medium']],
  },
  {
    key: 'mavi', pseudonym: 'Mavi Seren', initials: 'MS', kind: 'solo', genre: 'R&B', city: 'London', country: 'GB', region: 'diaspora',
    firstRelease: '2025-06-01', distributor: 'TuneCore', stage: null, stageSince: null, watch: true, trackedSince: '2026-09-07',
    headline: 'Fills the R&B gap on the roster; diaspora audience',
    metrics: { spotify_followers: three(9200, 6090, 4690), spotify_monthly_listeners: three(38900, 26800, 19700), youtube_subscribers: three(4100, 3760, 3300), tiktok_sound_uses: three(11000, 8100, 6200) },
    likesPerView: 5.2,
    releases: [['Late Bus', 'single', 1, '2026-10-30', 210000, 58], ['Amber', 'single', 1, '2026-07-18', 150000, 12]],
    log: [],
    contacts: [['management_email', 'm•••@seren-music.co.uk', 'Spotify artist bio', 'medium']],
  },
  {
    key: 'petrol', pseudonym: 'Petrol Bloom', initials: 'PB', kind: 'band', genre: 'Alt rock', city: 'Timișoara', country: 'RO', region: 'RO',
    firstRelease: '2023-11-03', distributor: 'DistroKid', stage: 'discovered', stageSince: '2026-12-05', watch: true, trackedSince: '2026-09-07',
    headline: 'Highest engagement tracked: 9.1% likes per view',
    metrics: { spotify_followers: three(7300, 5980, 4900), youtube_subscribers: three(5400, 4700, 4100), instagram_followers: three(12100, 11500, 10900) },
    likesPerView: 9.1,
    releases: [['Rugină', 'single', 1, '2026-10-16', 120000, 18]],
    log: [['2026-12-05', 'added', null, 'Added from Discover']],
    contacts: [['instagram_dm', '@petrolbloom', 'Instagram profile', 'medium']],
  },
  {
    key: 'tudor', pseudonym: 'Tudor Vâlcu', initials: 'TV', kind: 'solo', genre: 'Folk', city: 'Cluj-Napoca', country: 'RO', region: 'RO',
    firstRelease: '2024-02-16', distributor: 'DistroKid', stage: 'contacted', stageSince: '2026-12-03', watch: true, trackedSince: '2026-09-07',
    headline: 'A release every 5 weeks; small but loyal audience',
    metrics: { spotify_followers: three(4600, 3930, 3300), youtube_subscribers: three(2900, 2700, 2450) },
    likesPerView: 6.4,
    releases: [['Cântec de seară', 'single', 1, '2026-11-27', 64000, null], ['Dealul', 'single', 1, '2026-10-23', 71000, null], ['Moara', 'single', 1, '2026-09-18', 58000, null],
      ['Pânza', 'single', 1, '2026-08-14', 52000, null], ['Fum', 'single', 1, '2026-07-10', 49000, null]],
    log: [['2026-11-28', 'added', null, 'Added from Discover'], ['2026-12-03', 'outreach', 'instagram_dm', null]],
    contacts: [['instagram_dm', '@tudor.valcu', 'Instagram profile', 'medium']],
  },
  {
    key: 'ada', pseudonym: 'Ada Rusu', initials: 'AR', kind: 'solo', genre: 'Electropop', city: 'Chișinău', country: 'MD', region: 'MD',
    firstRelease: '2026-09-18', distributor: 'Amuse', stage: 'discovered', stageSince: '2026-12-12', watch: false, trackedSince: '2026-12-08',
    headline: 'First single picked up by 3 editorial playlists',
    metrics: { spotify_followers: [[0, 3100], [30, 2770], [85, 900]], youtube_subscribers: three(1200, 1110, 700) },
    likesPerView: 4.9,
    releases: [['Sticlă', 'single', 1, '2026-09-18', 230000, 22]],
    log: [['2026-12-12', 'added', null, 'Added from a Disco suggestion', { fromDisco: true }]],
    contacts: [['linktree_form', 'linktr.ee/adarusu', 'Link in bio', 'medium']],
    addedVia: 'disco',
  },
  {
    key: 'mavik', pseudonym: 'Mavik', initials: 'MA', kind: 'solo', genre: 'Hip-hop', city: 'Chișinău', country: 'MD', region: 'MD',
    firstRelease: '2025-10-01', distributor: 'DistroKid', stage: null, stageSince: null, watch: false, trackedSince: '2026-09-07',
    headline: 'Steady growth on YouTube, little elsewhere',
    metrics: { youtube_subscribers: three(8800, 8150, 7300), spotify_followers: three(2100, 2060, 1980) },
    likesPerView: 3.1,
    releases: [['Zona', 'single', 1, '2026-10-02', 90000, null]],
    log: [],
    contacts: [],
  },
];

const PROVIDER: Record<string, string> = {
  spotify_followers: 'spotify', spotify_monthly_listeners: 'spotify', youtube_subscribers: 'youtube', tiktok_sound_uses: 'manual', instagram_followers: 'instagram', likes_per_view: 'youtube',
};
export const SPIKE_ID = seedId('scout-spike-ilinca');

/** Log-linear between anchors; past the last anchor the last slope carries on to day 95. Tiny noise off the anchor days. */
function series(key: string, anchors: Anchors): { day: number; value: number }[] {
  const a = [...anchors].sort((x, y) => x[0] - y[0]);
  const lastDay = a.length >= 3 && a[a.length - 1][0] >= 90 ? 95 : a[a.length - 1][0];
  const out: { day: number; value: number }[] = [];
  for (let d = 0; d <= lastDay; d++) {
    const exact = a.find((p) => p[0] === d);
    if (exact) { out.push({ day: d, value: exact[1] }); continue; }
    let i = a.findIndex((p) => p[0] > d);
    if (i === -1) i = a.length - 1;
    const [d0, v0] = a[i - 1];
    const [d1, v1] = a[i];
    const v = Math.exp(Math.log(v0) + ((Math.log(v1) - Math.log(v0)) * (d - d0)) / (d1 - d0));
    out.push({ day: d, value: Math.round(v * (1 + 0.004 * (hash01(`${key}-${d}`) - 0.5))) });
  }
  return out;
}

const evidence = (distributor: string) => [
  { source: 'Release label field', finding: "Artist's own name on all releases", verdict: 'self_released' },
  { source: 'Distributor (℗ line)', finding: distributor, verdict: 'self_released' },
  { source: 'MusicBrainz / Discogs', finding: 'No label credit', verdict: 'self_released' },
  { source: 'Our roster and other majors', finding: 'Not listed', verdict: 'self_released' },
];

/** Stage, watchlist, log and the seeded spike, as on the morning of the demo. Also what demo reset restores. */
export async function restoreState(q: Q): Promise<void> {
  const ids = PERSONAS.map((p) => prospectId(p.key));
  for (const p of PERSONAS) {
    await q.exec(
      `update scout_prospects set stage = $2, stage_since = $3::timestamptz, owner_user_id = $4, signed_artist_id = null, signed_at = null, deal = null, score_at_signing = null,
              headline = $5, headline_ai = false where id = $1`,
      [prospectId(p.key), p.stage, p.stageSince ? at(p.stageSince) : null, p.stage ? SCOUT_USER : null, p.headline],
    );
  }
  await q.exec(`delete from scout_watchlist where prospect_id = any($1::uuid[]) or user_id = $2`, [ids, SCOUT_USER]);
  await q.exec(`delete from scout_log where prospect_id = any($1::uuid[])`, [ids]);
  for (const p of PERSONAS) {
    if (p.watch) await q.exec(`insert into scout_watchlist (user_id, prospect_id, created_at) values ($1, $2, $3) on conflict do nothing`, [SCOUT_USER, prospectId(p.key), at(p.trackedSince)]);
    for (const [i, l] of p.log.entries()) {
      await q.exec(
        `insert into scout_log (id, prospect_id, user_id, kind, method, note, meta, at) values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
        [seedId(`scout-log-${p.key}-${i}`), prospectId(p.key), SCOUT_USER, l[1], l[2], l[3], JSON.stringify(l[4] ?? {}), at(l[0], `1${i}:00`)],
      );
    }
  }
  await q.exec(`update scout_spikes set logged_at = null, logged_by = null where is_seed`);
}

export async function seedPersonas(q: Q): Promise<void> {
  const roster = await q.one<{ id: string; genre: string | null; home_city: string | null }>(`select id, genre, home_city from artists where name = 'The Northline'`);
  for (const p of PERSONAS) {
    await q.exec(
      `insert into scout_prospects (id, pseudonym, initials, kind, genre, city, country, region_tag, first_release_on, label_status, distributor, label_evidence, headline,
                                    added_via, is_demo, is_seed, tracked_since)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'self_released', $10, $11::jsonb, $12, $13, true, true, $14)
       on conflict (id) do update set pseudonym = excluded.pseudonym, genre = excluded.genre, city = excluded.city, label_evidence = excluded.label_evidence, tracked_since = excluded.tracked_since`,
      [prospectId(p.key), p.pseudonym, p.initials, p.kind, p.genre, p.city, p.country, p.region, p.firstRelease, p.distributor, JSON.stringify(evidence(p.distributor)), p.headline,
       p.addedVia ?? 'seed', at(p.trackedSince)],
    );
    // Demo history. A real point for the same day (from a provider) is never overwritten.
    const rows: { metric: string; day: string; value: number }[] = [];
    for (const [metric, anchors] of Object.entries(p.metrics)) {
      for (const s of series(`${p.key}-${metric}`, anchors)) rows.push({ metric, day: addDays(LAST_DAY, -s.day), value: s.value });
    }
    for (let d = 0; d <= 95; d++) rows.push({ metric: 'likes_per_view', day: addDays(LAST_DAY, -d), value: p.likesPerView });
    await q.exec(
      `insert into scout_metric_snapshots (prospect_id, metric, captured_on, value, provider, is_demo, captured_at)
       select $1, m, d::date, v, pr, true, d::date + interval '6 hours' from unnest($2::text[], $3::text[], $4::numeric[], $5::text[]) as t(m, d, v, pr)
       on conflict (prospect_id, metric, captured_on) do update set value = excluded.value where scout_metric_snapshots.is_demo`,
      [prospectId(p.key), rows.map((r) => r.metric), rows.map((r) => r.day), rows.map((r) => r.value), rows.map((r) => PROVIDER[r.metric] ?? 'demo')],
    );
    await q.exec(`delete from scout_releases where prospect_id = $1 and is_demo`, [prospectId(p.key)]);
    for (const [i, r] of p.releases.entries()) {
      await q.exec(
        `insert into scout_releases (id, prospect_id, title, kind, tracks, released_on, plays, plays_growth_pct, provider, is_demo) values ($1, $2, $3, $4, $5, $6, $7, $8, 'demo', true)`,
        [seedId(`scout-release-${p.key}-${i}`), prospectId(p.key), r[0], r[1], r[2], r[3], r[4], r[5]],
      );
    }
    await q.exec(`delete from scout_contact_methods where prospect_id = $1`, [prospectId(p.key)]);
    for (const [i, c] of p.contacts.entries()) {
      await q.exec(`insert into scout_contact_methods (id, prospect_id, kind, display, source, confidence, sort_order) values ($1, $2, $3, $4, $5, $6, $7)`,
        [seedId(`scout-contact-${p.key}-${i}`), prospectId(p.key), c[0], c[1], c[2], c[3], i]);
    }
  }
  // The roster artist that came through the scout: score frozen at signing.
  await q.exec(
    `insert into scout_prospects (id, pseudonym, initials, kind, genre, city, country, region_tag, label_status, stage, stage_since, owner_user_id, added_via, is_demo, is_seed,
                                  signed_artist_id, signed_at, deal, score, score_at_signing, tracked_since, headline)
     values ($1, 'The Northline', 'TN', 'band', $2, $3, 'RO', 'RO', 'signed', 'signed', $4, $5, 'seed', true, true, $6, $4, 'Album deal · 3 years', 86, 86, '2025-11-02T10:00:00+02:00',
             'Signed 14 March 2026. Now tracked in Management.')
     on conflict (id) do nothing`,
    [prospectId('northline'), roster?.genre ?? 'Indie rock', roster?.home_city ?? 'Cluj-Napoca', at('2026-03-14'), SCOUT_USER, roster?.id ?? null],
  );
  if (roster) await q.exec(`update artists set source_prospect_id = $2 where id = $1 and source_prospect_id is null`, [roster.id, prospectId('northline')]);

  await q.exec(
    `insert into scout_spikes (id, prospect_id, metric, delta, multiple, window_hours, facts, detected_at, is_seed)
     values ($1, $2, 'youtube_subscribers', 4100, 9.3, 24, $3::jsonb, '2026-12-12T06:00:00+02:00', true) on conflict (id) do nothing`,
    [SPIKE_ID, prospectId('ilinca'), JSON.stringify({
      trigger: "a live-session clip of 'Ploaie de mai'", clipViews: 380000, commentsLanguage: 'mostly in Romanian',
      related: [{ metric: 'spotify_followers', delta: 2100, window: 'overnight' }], latestRelease: 'Ploaie de mai',
    })],
  );
  await restoreState(q);
  await q.exec(`select scout_refresh_scores('2026-12-12'::date)`);
}
