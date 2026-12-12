import { qk } from '@client/query-keys';
import type { SyncMap } from '@client/sync';

// Fans are addressed by few events; the inbox badge (in every /sync answer) is the main signal, see useFanSync.
export const syncMap: SyncMap = {
  'demo.reset': [qk.fan.all, ['footage'], qk.platform.me],
  'footage.match': [['footage', 'mine'], qk.fan.inbox, qk.fan.home],
  'campaign.sent': [qk.fan.inbox, qk.fan.home],
  'event.*': [['fan', 'events'], ['fan', 'event'], qk.fan.home],
  'artist.fan_page_created': [qk.fan.artists, ['fan', 'events']],
};
