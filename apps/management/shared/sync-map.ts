import { qk, type SyncMap } from '@client';

const m = qk.management;

/** FLOWS §0 and the Management workstream §5. Keys are prefixes of the TanStack query keys. */
export const syncMap: SyncMap = {
  'artist.*': [m.signings, ['management', 'roster'], m.filters],
  'event.created': [['management', 'events'], ['management', 'overview'], m.signings, ['management', 'alerts'], m.filters],
  'event.updated': [['management', 'events'], ['management', 'event'], ['management', 'overview']],
  'order.created': [['management', 'events'], ['management', 'event'], ['management', 'overview'], ['management', 'campaign-results'], ['management', 'fans'], ['management', 'alerts'], ['management', 'disco']],
  'offer.claimed': [['management', 'events'], ['management', 'event'], ['management', 'overview'], ['management', 'campaign-results'], ['management', 'fans']],
  'campaign.sent': [m.campaigns, ['management', 'alerts'], ['management', 'disco']],
  'follow.changed': [['management', 'fans'], ['management', 'roster']],
  'news.analysed': [['management', 'news'], ['management', 'news-item'], ['management', 'overview']],
  'footage.*': [qk.footage.all],
  'demo.reset': [m.all],
};

/** Toast text per event (FLOWS §0). Functions get the event payload. */
export const TOAST_ON_EVENT: Record<string, (payload: Record<string, unknown>) => string | null> = {
  'artist.signed': (p) => (typeof p.name === 'string' ? `New signing from Talent scout: ${p.name}` : 'New signing from Talent scout'),
  'artist.joined': (p) => (typeof p.name === 'string' ? `${p.name} joined the Artist app` : 'A new signing joined the Artist app'),
  'footage.scanned': (p) => (typeof p.matchedFans === 'number' && p.matchedFans > 0 ? `Scan finished: ${p.matchedFans} fan${p.matchedFans === 1 ? '' : 's'} found` : null),
  'order.created': (p) => (p.campaignId ? `${Number(p.qty ?? 1) === 1 ? '1 ticket' : `${p.qty} tickets`} from a campaign` : null),
};

export const API_URL_DEFAULT = 'https://api-production-66b96e10.up.railway.app/api';
