import { seedId } from '../src/core/ids';
import type { ArtistKey } from './core-data';

// SEED.md §7. First-28-day totals are exact; everything else is shaped around them.
export interface TrackSeed {
  key: string;
  title: string;
  artist: ArtistKey;
  released: string;
  /** first 28 days: Spotify streams, Apple Music plays, YouTube official video views */
  spotify: number;
  apple: number;
  youtube: number;
  prev: string | null;
  saveRate: number;
  /** plays per listener */
  ratio: number;
  durationS: number;
  /** multiply daily plays by `factor`, ramping in over `over` days from day `fromDay` */
  ramp?: { fromDay: number; over: number; factor: number };
}

export const TRACKS: TrackSeed[] = [
  { key: 'club-volta', title: 'Club Volta', artist: 'kosta', released: '2026-11-14', spotify: 1_310_000, apple: 420_000, youtube: 680_000, prev: 'neon-bloc', saveRate: 9.4, ratio: 2.3, durationS: 194, ramp: { fromDay: 20, over: 4, factor: 2.6 } },
  { key: 'neon-bloc', title: 'Neon Bloc', artist: 'kosta', released: '2026-08-08', spotify: 950_000, apple: 306_000, youtube: 490_000, prev: 'mechanic-sunrise', saveRate: 7.1, ratio: 2.4, durationS: 211 },
  { key: 'mechanic-sunrise', title: 'Mechanic Sunrise', artist: 'kosta', released: '2026-03-20', spotify: 700_000, apple: 220_000, youtube: 300_000, prev: null, saveRate: 6.6, ratio: 2.5, durationS: 226 },
  { key: 'paper-lanterns', title: 'Paper Lanterns', artist: 'mira-vale', released: '2026-10-10', spotify: 820_000, apple: 310_000, youtube: 270_000, prev: 'salt-static', saveRate: 11.2, ratio: 2.2, durationS: 203 },
  { key: 'salt-static', title: 'Salt & Static', artist: 'mira-vale', released: '2026-06-05', spotify: 760_000, apple: 270_000, youtube: 240_000, prev: 'glasshouse', saveRate: 10.4, ratio: 2.3, durationS: 188 },
  { key: 'glasshouse', title: 'Glasshouse', artist: 'mira-vale', released: '2025-11-20', spotify: 610_000, apple: 230_000, youtube: 200_000, prev: null, saveRate: 9.8, ratio: 2.4, durationS: 219 },
  { key: 'ash-linden', title: 'Ash & Linden', artist: 'silva', released: '2026-09-26', spotify: 380_000, apple: 160_000, youtube: 140_000, prev: 'winter-psalm', saveRate: 12.1, ratio: 2.1, durationS: 241 },
  { key: 'winter-psalm', title: 'Winter Psalm', artist: 'silva', released: '2026-05-15', spotify: 420_000, apple: 170_000, youtube: 150_000, prev: 'stone-river', saveRate: 11.7, ratio: 2.2, durationS: 254 },
  { key: 'stone-river', title: 'Stone River', artist: 'silva', released: '2025-12-05', spotify: 300_000, apple: 130_000, youtube: 110_000, prev: null, saveRate: 10.9, ratio: 2.3, durationS: 232 },
  { key: 'northbound', title: 'Northbound', artist: 'the-northline', released: '2026-10-31', spotify: 900_000, apple: 330_000, youtube: 420_000, prev: 'coldwater', saveRate: 8.8, ratio: 2.5, durationS: 207 },
  { key: 'coldwater', title: 'Coldwater', artist: 'the-northline', released: '2026-04-17', spotify: 780_000, apple: 290_000, youtube: 360_000, prev: 'static-coast', saveRate: 8.5, ratio: 2.6, durationS: 198 },
  { key: 'static-coast', title: 'Static Coast', artist: 'the-northline', released: '2025-09-12', spotify: 640_000, apple: 240_000, youtube: 290_000, prev: null, saveRate: 8.0, ratio: 2.7, durationS: 215 },
];

export const trackId = (key: string) => seedId('track-' + key);
export const releaseId = (key: string) => seedId('release-' + key);
export const videoId = (key: string) => seedId('video-' + key);

export interface ShortSeed {
  key: string;
  title: string;
  track: string;
  published: string;
  /** views in the first 28 days (or to date when younger) */
  views: number;
  durationS: number;
  avgViewS: number;
  ramp?: { fromDay: number; over: number; factor: number };
}
export const SHORTS: ShortSeed[] = [
  { key: 'short-club-volta', title: 'Club Volta — the drop (Short)', track: 'club-volta', published: '2026-11-16', views: 2_040_000, durationS: 15, avgViewS: 13, ramp: { fromDay: 16, over: 3, factor: 4 } },
  { key: 'short-paper-lanterns', title: 'Paper Lanterns — live in the van (Short)', track: 'paper-lanterns', published: '2026-10-14', views: 610_000, durationS: 28, avgViewS: 19 },
  { key: 'short-northbound', title: 'Northbound — soundcheck (Short)', track: 'northbound', published: '2026-11-03', views: 880_000, durationS: 22, avgViewS: 16 },
  { key: 'short-ash-linden', title: 'Ash & Linden — one take (Short)', track: 'ash-linden', published: '2026-09-30', views: 240_000, durationS: 41, avgViewS: 24 },
];

/** Top streaming cities on Spotify: [city, country, share %] (SEED §7). */
export const CITIES: Record<ArtistKey, [string, string, number][]> = {
  'mira-vale': [['București', 'RO', 31], ['Iași', 'RO', 18], ['Cluj-Napoca', 'RO', 12], ['Chișinău', 'MD', 9], ['Timișoara', 'RO', 7], ['Constanța', 'RO', 5], ['Brașov', 'RO', 4]],
  kosta: [['București', 'RO', 38], ['Timișoara', 'RO', 14], ['Cluj-Napoca', 'RO', 11], ['Chișinău', 'MD', 8], ['Iași', 'RO', 6], ['Constanța', 'RO', 5], ['Oradea', 'RO', 3]],
  silva: [['Chișinău', 'MD', 24], ['București', 'RO', 22], ['Iași', 'RO', 15], ['Cluj-Napoca', 'RO', 10], ['Bălți', 'MD', 6], ['Brașov', 'RO', 4], ['Suceava', 'RO', 3]],
  'the-northline': [['Cluj-Napoca', 'RO', 29], ['București', 'RO', 27], ['Timișoara', 'RO', 9], ['Iași', 'RO', 8], ['Sibiu', 'RO', 6], ['Brașov', 'RO', 5], ['Chișinău', 'MD', 4]],
};

/** Spotify monthly-listener growth over the last 30 days. */
export const LISTENER_GROWTH: Record<ArtistKey, number> = { 'mira-vale': 0.062, kosta: 0.148, silva: 0.021, 'the-northline': 0.084 };

export const PLAYLISTS = [
  { name: 'Hot Hits România', kind: 'editorial', followers: 312_000 },
  { name: 'Fresh Finds Balkans', kind: 'editorial', followers: 96_000 },
  { name: 'Release Radar', kind: 'algorithmic', followers: null },
  { name: 'Discover Weekly', kind: 'algorithmic', followers: null },
  { name: 'Club Bucharest 2026', kind: 'listener', followers: 18_000 },
  { name: 'Indie RO', kind: 'editorial', followers: 54_000 },
  { name: 'Seri liniștite', kind: 'listener', followers: 9_400 },
  { name: 'Moldova Now', kind: 'editorial', followers: 41_000 },
] as const;

export const ANALYTICS_START = '2025-09-01';
