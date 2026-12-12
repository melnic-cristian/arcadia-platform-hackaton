import { seedId } from '../src/core/ids';
import type { ArtistKey } from './core-data';

// SEED.md §6, §9, §10 as data.

/** [artist, city, venue, date, capacity] */
export const PAST_SHOWS: [ArtistKey, string, string, string, number][] = [
  ['kosta', 'Constanța', 'Sala Sporturilor', '2026-01-17', 2000],
  ['the-northline', 'Brașov', 'Sala Sporturilor', '2026-01-31', 1800],
  ['silva', 'Sibiu', 'Sala Thalia', '2026-02-14', 900],
  ['mira-vale', 'București', 'Arenele Romane', '2026-02-28', 5000],
  ['kosta', 'Oradea', 'Arena Antonio Alexe', '2026-03-14', 2200],
  ['the-northline', 'Iași', 'Sala Polivalentă', '2026-03-28', 2400],
  ['mira-vale', 'Craiova', 'Sala Polivalentă', '2026-04-25', 3000],
  ['silva', 'Chișinău', 'Palatul Național', '2026-05-09', 1300],
  ['kosta', 'Cluj-Napoca', 'BT Arena', '2026-05-23', 6000],
  ['the-northline', 'Galați', 'Patinoarul Dunărea', '2026-06-06', 2600],
  ['mira-vale', 'București', 'Romexpo', '2026-06-13', 12000],
  ['mira-vale', 'Timișoara', 'Sala Capitol', '2026-06-20', 900],
  ['silva', 'București', 'Arenele Romane', '2026-07-04', 5000],
  ['the-northline', 'Cluj-Napoca', 'Cluj Arena', '2026-07-18', 15000],
  ['kosta', 'Mamaia', 'Club Volta Beach', '2026-07-25', 12000],
  ['the-northline', 'București', 'Arenele Romane', '2026-08-08', 5000],
  ['mira-vale', 'Cluj-Napoca', 'Form Space', '2026-08-29', 1500],
  ['silva', 'Iași', 'Teatrul Național', '2026-09-12', 800],
  ['kosta', 'București', 'Sala Palatului', '2026-09-26', 4000],
  ['the-northline', 'Cluj-Napoca', 'BT Arena', '2026-10-10', 6000],
  ['mira-vale', 'Chișinău', 'Arena Chișinău', '2026-10-24', 5000],
  ['silva', 'Brașov', 'Reduta', '2026-11-07', 600],
  ['kosta', 'Iași', 'Sala Polivalentă', '2026-11-21', 2400],
  ['the-northline', 'Sibiu', 'Sala Transilvania', '2026-11-28', 2000],
];
export const pastShowId = (artist: string, date: string) => seedId(`past-show-${artist}-${date}`);

export const TEMPLATE = {
  releasePush: seedId('template-new-release-push'),
  tierEarly: seedId('template-tier-early-access'),
  goldEarly: seedId('template-gold-early-access'),
  bundle: seedId('template-slow-sales-bundle'),
  newsUpdate: seedId('template-news-update'),
};

const GUARDRAILS = { max_one_offer_per_days: 14, no_offers_last_days: 3, manager_review: true };

export const TEMPLATES = [
  {
    id: TEMPLATE.releasePush, name: 'New release push', type: 'push',
    triggers: [{ rule: 'release_no_push', params: { window_days: 42 } }],
    audience: { follows_artist: true, bought_before: false, tiers: ['Gold', 'Silver', 'Fan'], exclude_event_ticket_holders: false, push_opt_in: true },
    offer: null,
    message: { title: '{artist}: "{release}" is out now', body: 'The new single from {artist} is out. Listen now, and catch it live: {next_show}.' },
  },
  {
    id: TEMPLATE.tierEarly, name: 'Tier early access', type: 'offer',
    triggers: [{ rule: 'pace_below', params: { threshold_pct: 75 } }],
    audience: { follows_artist: true, bought_before: true, tiers: ['Gold', 'Silver'], exclude_event_ticket_holders: true, push_opt_in: true },
    offer: { kind: 'early_access', title: '48h early access to VIP', detail: 'First pick of VIP tickets for 48 hours.', window_hours: 48, discount_pct: null, per_fan_limit: 2, total_cap: 300, ticket_type: 'vip', loyalty_bonus: 0 },
    message: { title: '{artist} in {city}: 48 hours early access', body: 'As a {tier} fan you get first pick of VIP tickets for {date}, from {price}. Early access ends in 48 hours.' },
  },
  {
    id: TEMPLATE.goldEarly, name: 'Gold-only early access', type: 'offer',
    triggers: [{ rule: 'pace_below', params: { threshold_pct: 60 } }, { rule: 'news_flag', params: { categories: ['promo'] } }],
    audience: { follows_artist: false, bought_before: false, tiers: ['Gold'], exclude_event_ticket_holders: true, push_opt_in: true },
    offer: { kind: 'early_access', title: 'Gold early access', detail: '72 hours to book before anyone else.', window_hours: 72, discount_pct: null, per_fan_limit: 2, total_cap: 200, ticket_type: null, loyalty_bonus: 0 },
    message: { title: 'Gold early access: {artist} in {city}', body: 'You are one of our Gold fans, so you get 72 hours to book {artist} on {date} before anyone else. From {price}.' },
  },
  {
    id: TEMPLATE.bundle, name: 'Slow sales bundle', type: 'offer',
    triggers: [{ rule: 'pace_below', params: { threshold_pct: 70 } }],
    audience: { follows_artist: true, bought_before: true, tiers: ['Gold', 'Silver', 'Fan'], exclude_event_ticket_holders: true, push_opt_in: true },
    offer: { kind: 'bundle', title: 'After-party included this week only', detail: 'Buy a ticket this week and the after-party is included.', window_hours: 168, discount_pct: null, per_fan_limit: 4, total_cap: 400, ticket_type: null, loyalty_bonus: 20 },
    message: { title: '{artist} in {city}: after-party included', body: 'Buy your ticket this week and the after-party at Club Volta is on us. {date}, {venue}.' },
  },
  {
    id: TEMPLATE.newsUpdate, name: 'News update to followers', type: 'push',
    triggers: [{ rule: 'news_flag', params: { categories: ['risk', 'promo'] } }],
    audience: { follows_artist: true, bought_before: false, tiers: ['Gold', 'Silver', 'Fan'], exclude_event_ticket_holders: false, push_opt_in: true },
    offer: null,
    message: { title: 'An update from {artist}', body: 'A quick update from the {artist} team. Next show: {next_show}. Thanks for being here.' },
  },
].map((t) => ({ ...t, guardrails: GUARDRAILS }));

export interface PastCampaign {
  key: string;
  name: string;
  artist: ArtistKey;
  template: string;
  sent: string;
  audience: number;
  openRatePct: number;
  /** conversion % by tier Gold / Silver / Fan (offers only) */
  conversion?: [number, number, number];
  title: string;
  body: string;
  /** an upcoming event whose seeded orders get tagged, or a past show */
  event?: string;
  pastShow?: string;
  label?: string;
}

export const PAST_CAMPAIGNS: PastCampaign[] = [
  { key: 'neon-bloc-push', name: 'Neon Bloc release push', artist: 'kosta', template: TEMPLATE.releasePush, sent: '2026-08-09', audience: 7600, openRatePct: 37.2, title: 'KOSTA: "Neon Bloc" is out now', body: 'The new single from KOSTA is out. Listen now, and catch it live: Sala Palatului, București, 26 September.' },
  { key: 'paper-lanterns-push', name: 'Paper Lanterns release push', artist: 'mira-vale', template: TEMPLATE.releasePush, sent: '2026-10-11', audience: 1300, openRatePct: 41, title: 'Mira Vale: "Paper Lanterns" is out now', body: 'The new single from Mira Vale is out. Listen now, and catch it live: Arena Chișinău, 24 October.' },
  { key: 'northbound-push', name: 'Northbound release push', artist: 'the-northline', template: TEMPLATE.releasePush, sent: '2026-11-01', audience: 7200, openRatePct: 35, title: 'The Northline: "Northbound" is out now', body: 'The new single from The Northline is out. Listen now, and catch it live: Sala Transilvania, Sibiu, 28 November.' },
  { key: 'constanta-bundle', name: 'Constanța after-party bundle', artist: 'kosta', template: TEMPLATE.bundle, sent: '2025-07-02', audience: 2100, openRatePct: 44, conversion: [9, 7, 5.5], title: 'KOSTA in Constanța: after-party included', body: 'Buy your ticket this week and the after-party is on us.', label: 'Constanța' },
  { key: 'brasov-bundle', name: 'Brașov bundle', artist: 'the-northline', template: TEMPLATE.bundle, sent: '2025-09-18', audience: 2600, openRatePct: 42, conversion: [8, 6.6, 5], title: 'The Northline in Brașov: after-party included', body: 'Buy your ticket this week and the after-party is on us.', label: 'Brașov' },
  { key: 'sibiu-bundle', name: 'Sibiu bundle', artist: 'silva', template: TEMPLATE.bundle, sent: '2025-11-06', audience: 1900, openRatePct: 47, conversion: [10, 7.2, 5.8], title: 'SILVA in Sibiu: after-party included', body: 'Buy your ticket this week and the after-party is on us.', pastShow: '2026-02-14', label: 'Sibiu' },
  { key: 'oradea-bundle', name: 'Oradea bundle', artist: 'kosta', template: TEMPLATE.bundle, sent: '2026-02-12', audience: 2400, openRatePct: 45, conversion: [8.5, 7, 5.2], title: 'KOSTA in Oradea: after-party included', body: 'Buy your ticket this week and the after-party is on us.', pastShow: '2026-03-14', label: 'Oradea' },
  { key: 'craiova-bundle', name: 'Craiova bundle', artist: 'mira-vale', template: TEMPLATE.bundle, sent: '2026-04-23', audience: 1200, openRatePct: 49, conversion: [11, 8, 6], title: 'Mira Vale in Craiova: after-party included', body: 'Buy your ticket this week and the after-party is on us.', pastShow: '2026-04-25', label: 'Craiova' },
  { key: 'galati-bundle', name: 'Galați bundle', artist: 'the-northline', template: TEMPLATE.bundle, sent: '2026-06-04', audience: 2800, openRatePct: 43, conversion: [8, 6.5, 5.1], title: 'The Northline in Galați: after-party included', body: 'Buy your ticket this week and the after-party is on us.', pastShow: '2026-06-06', label: 'Galați' },
  { key: 'cluj-vip', name: 'Cluj VIP early access', artist: 'the-northline', template: TEMPLATE.tierEarly, sent: '2026-09-20', audience: 1700, openRatePct: 52, conversion: [6.1, 7.2, 0], title: 'The Northline in Cluj: 48 hours early access', body: 'As a Gold or Silver fan you get first pick of VIP tickets for 13 December.', event: 'northline-cluj', label: 'Cluj' },
  { key: 'bucuresti-vip', name: 'București VIP early access', artist: 'mira-vale', template: TEMPLATE.tierEarly, sent: '2026-10-05', audience: 900, openRatePct: 55, conversion: [5.8, 7.1, 0], title: 'Mira Vale in București: 48 hours early access', body: 'As a Gold or Silver fan you get first pick of Golden circle tickets for 20 December.', event: 'mira-buc', label: 'București' },
];
export const pastCampaignId = (key: string) => seedId('campaign-' + key);

export const TOUR_MANAGER = { role: 'Tour manager', name: 'Ioana M.', phone: '+40 7•• ••• 312' };
export const SCHEDULE_EXTRA = {
  iasi: {
    setTime: '21:30 – 23:00',
    dayPlan: [
      { time: '10:00', title: 'Leave București', detail: 'Label van from Arcadia office · about 5 h' },
      { time: '15:00', title: 'Hotel check-in', detail: 'Hotel Copou · 2 rooms booked' },
      { time: '16:30', title: 'Soundcheck', detail: '45 min · in-ear monitors from venue' },
      { time: '19:00', title: 'Doors', detail: '' },
      { time: '20:15', title: 'Support act', detail: '35 min' },
      { time: '21:30', title: 'Your set', detail: '90 min · encore planned' },
    ],
    contacts: [TOUR_MANAGER, { role: 'Venue promoter', name: 'Vlad S. · Iași Live', phone: '+40 7•• ••• 908' }],
    riders: [
      { kind: 'Hospitality', status: 'approved', detail: 'Approved 2 Dec' },
      { kind: 'Technical', status: 'open', detail: '1 item open: 2 extra in-ear packs' },
    ],
  },
  scheduleOnly: [
    { key: 'mira-chisinau-2027', artist: 'mira-vale' as ArtistKey, kind: 'show', status: 'draft', title: 'Chișinău headline show', venue: 'Palatul Republicii', city: 'Chișinău', date: '2027-05-15', time: '20:00', onSale: '2027-01-10', setTime: null as string | null },
    { key: 'mira-dunarea-2027', artist: 'mira-vale' as ArtistKey, kind: 'festival', status: 'confirmed', title: 'Dunărea Sound Festival · main stage, 45 min', venue: 'Dunărea Sound Festival', city: 'Galați', date: '2027-07-18', time: '19:00', onSale: null as string | null, setTime: '21:00 – 21:45' },
  ],
};
