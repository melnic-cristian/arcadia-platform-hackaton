import { qk, type SyncMap } from '@client';

const calendar = ['artist', 'calendar'] as const;
const show = ['artist', 'show'] as const;
const news = ['artist', 'news'] as const;
const newsItem = ['artist', 'newsItem'] as const;

/** FLOWS §0 and workstream §4. Keys are prefixes of the TanStack query keys. */
export const syncMap: SyncMap = {
  'event.created': [qk.artist.home, calendar, show],
  'event.updated': [qk.artist.home, calendar, show],
  'schedule.updated': [qk.artist.home, calendar, show],
  'news.analysed': [qk.artist.home, news, newsItem],
  'footage.*': [qk.artist.home, qk.footage.all],
  'artist.onboarding_step': [qk.artist.me, qk.artist.home],
  'artist.profile_updated': [qk.artist.me],
  'artist.platform_connected': [qk.artist.me, qk.artist.home],
  'artist.fan_page_created': [qk.artist.me, qk.artist.home],
  'demo.reset': [qk.artist.all, qk.footage.all],
};

export const TOAST_ON_EVENT: Record<string, string> = {
  'event.created': 'New show in your calendar.',
};

export const API_URL_DEFAULT = 'https://api.callantis.ro/api';
