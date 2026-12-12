import { config } from '../../core/config';
import { getJson, Provider, Ref } from './types';

// Last.fm: listeners and plays, for prospects re-pointed at a Last.fm artist (npm run scout:repoint). The ref's external id is the artist name on Last.fm (kept only in scout_provider_refs).
const key = () => config().LASTFM_API_KEY;
const get = (params: string) => getJson('lastfm', `https://ws.audioscrobbler.com/2.0/?format=json&api_key=${key()}&${params}`);

export const lastfm: Provider = {
  id: 'lastfm', label: 'Last.fm', metrics: ['lastfm_listeners', 'lastfm_playcount'], rate: 4,
  enabled: () => Boolean(key()),

  async snapshot(ref: Ref) {
    const res = await get(`method=artist.getinfo&artist=${encodeURIComponent(ref.externalId)}&autocorrect=0`);
    const s = res?.artist?.stats;
    if (!s) return [];
    return [{ metric: 'lastfm_listeners', value: Number(s.listeners ?? 0) }, { metric: 'lastfm_playcount', value: Number(s.playcount ?? 0) }];
  },
};
