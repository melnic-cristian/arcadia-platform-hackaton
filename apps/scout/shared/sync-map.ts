import { qk, type SyncMap } from '@client';

const discover = ['scout', 'discover'] as const;
const prospect = ['scout', 'prospect'] as const;
const watchlist = ['scout', 'watchlist'] as const;
const card = ['scout', 'card'] as const;
const compare = ['scout', 'compare'] as const;

/** Workstream scout §4. Keys are prefixes of the TanStack query keys. */
export const syncMap: SyncMap = {
  'scout.*': [qk.scout.pipeline, discover, watchlist, prospect, card, compare],
  'artist.signed': [qk.scout.signed, qk.scout.pipeline, discover, prospect, card],
  'artist.invite_sent': [qk.scout.signed],
  'artist.invite_opened': [qk.scout.signed, qk.scout.pipeline],
  'artist.joined': [qk.scout.signed, qk.scout.pipeline],
  'artist.platform_connected': [qk.scout.signed, qk.scout.pipeline],
  'demo.reset': [qk.scout.all],
};

export const TOAST_ON_EVENT: Record<string, string> = {
  'scout.spike': 'New spike on your watchlist.',
};

export const API_URL_DEFAULT = 'https://api.callantis.ro/api';
