import { seedId } from '../src/core/ids';

// SEED.md §2–§4 as data. Everything is fictional and deterministic.

export const ARTISTS = [
  { key: 'mira-vale', name: 'Mira Vale', genre: 'Indie pop', monthlyListeners: 228_000, homeCity: 'București' },
  { key: 'kosta', name: 'KOSTA', genre: 'Electronic / club', monthlyListeners: 312_000, homeCity: 'București' },
  { key: 'silva', name: 'SILVA', genre: 'Alt-folk', monthlyListeners: 141_000, homeCity: 'Chișinău' },
  { key: 'the-northline', name: 'The Northline', genre: 'Indie rock', monthlyListeners: 265_000, homeCity: 'Cluj-Napoca' },
] as const;
export type ArtistKey = (typeof ARTISTS)[number]['key'];
export const artistId = (key: string) => seedId('artist-' + key);

export const ADDONS = [
  { id: 'vip', title: 'VIP upgrade', detail: 'Balcony view, fast entry, 1 drink', price: 120, featured: true, sort: 1 },
  { id: 'after', title: 'After-party', detail: 'Club Volta, from 00:30', price: 70, featured: false, sort: 2 },
  { id: 'hoodie', title: 'Tour hoodie, pick up at venue', detail: 'Skip the merch queue', price: 180, featured: false, sort: 3 },
] as const;

export interface TicketTypeSeed {
  key: string;
  label: string;
  capacity: number;
  price: number;
  sold: number;
  description: string;
}
export interface EventSeed {
  key: string;
  id: string;
  artist: ArtistKey;
  title: string | null;
  venue: string;
  city: string;
  /** Local (Europe/Bucharest) date and doors time. */
  date: string;
  doors: string;
  capacity: number;
  fee: number;
  types: TicketTypeSeed[];
  salesOpen: string;
  presale?: boolean;
  grantOnSignup?: boolean;
  about: string;
  /** [daysOut, % of capacity] */
  usual: [number, number][];
  /** [daysOut, value]; value is % of capacity, or tickets when the third item is 'tickets'. Ends on 11 Dec. */
  actual: [number, number, 'tickets'?][];
}

const GA = 'Standing, general admission';
const GOLD = 'Front section, separate entrance';

export const EVENTS: EventSeed[] = [
  {
    key: 'mira-buc', id: '11111111-1111-4111-8111-111111111111', artist: 'mira-vale', title: 'Tour closing night',
    venue: 'Arena Hall', city: 'București', date: '2026-12-20', doors: '20:00', capacity: 5000, fee: 25, grantOnSignup: true,
    types: [
      { key: 'ga', label: 'General admission', capacity: 4200, price: 189, sold: 3720, description: GA },
      { key: 'golden', label: 'Golden circle', capacity: 800, price: 259, sold: 680, description: GOLD },
    ],
    salesOpen: '2026-08-01',
    about: 'The last night of the Paper Lanterns tour. Full band, the whole record and a few older songs.',
    usual: [[141, 0], [139, 20], [100, 34], [60, 47], [30, 64], [20, 72], [9, 90], [0, 100]],
    actual: [[141, 0], [139, 18], [100, 30], [60, 42], [30, 64], [20, 74], [9, 88]],
  },
  {
    key: 'silva-buc', id: '22222222-2222-4222-8222-222222222222', artist: 'silva', title: 'Winter show',
    venue: 'Sala Mare', city: 'București', date: '2026-12-28', doors: '19:30', capacity: 2200, fee: 20,
    types: [
      { key: 'ga', label: 'General admission', capacity: 1800, price: 149, sold: 1390, description: GA },
      { key: 'balcony', label: 'Balcony', capacity: 400, price: 179, sold: 260, description: 'Seated, balcony' },
    ],
    salesOpen: '2026-09-10',
    about: 'An evening of Ash & Linden and older songs, with a string trio.',
    usual: [[109, 0], [107, 20], [80, 35], [45, 52], [28, 60], [17, 77], [0, 100]],
    actual: [[109, 0], [107, 19], [80, 34], [45, 50], [28, 58], [17, 75]],
  },
  {
    key: 'kosta-buc', id: '33333333-3333-4333-8333-333333333333', artist: 'kosta', title: null,
    venue: 'Club Volta', city: 'București', date: '2027-01-09', doors: '21:00', capacity: 900, fee: 12,
    types: [{ key: 'ga', label: 'General admission', capacity: 900, price: 89, sold: 610, description: GA }],
    salesOpen: '2026-10-15',
    about: 'A club night at home: three hours, new material from the Club Volta sessions.',
    usual: [[86, 0], [84, 25], [60, 38], [40, 50], [29, 66], [0, 100]],
    actual: [[86, 0], [84, 26], [60, 38], [40, 50], [29, 67.8]],
  },
  {
    key: 'northline-buc', id: '44444444-4444-4444-8444-444444444444', artist: 'the-northline', title: null,
    venue: 'Arena Hall', city: 'București', date: '2027-01-24', doors: '20:00', capacity: 5000, fee: 20, presale: true,
    types: [
      { key: 'ga', label: 'General admission', capacity: 4200, price: 169, sold: 1960, description: GA },
      { key: 'golden', label: 'Golden circle', capacity: 800, price: 239, sold: 390, description: GOLD },
    ],
    salesOpen: '2026-11-01',
    about: 'The Northbound tour reaches the capital. Support act to be announced.',
    usual: [[84, 0], [82, 14], [54, 30], [44, 45], [20, 70], [0, 100]],
    actual: [[84, 0], [82, 15], [54, 31], [44, 47]],
  },
  {
    key: 'mira-iasi', id: seedId('event-mira-iasi'), artist: 'mira-vale', title: 'Spring show',
    venue: 'Sala Polivalentă', city: 'Iași', date: '2027-03-14', doors: '20:00', capacity: 2400, fee: 18,
    types: [
      { key: 'ga', label: 'General admission', capacity: 1700, price: 169, sold: 812, description: GA },
      { key: 'golden', label: 'Golden circle', capacity: 400, price: 249, sold: 124, description: GOLD },
      { key: 'vip', label: 'VIP balcony', capacity: 300, price: 349, sold: 48, description: 'Seated balcony, fast entry, 1 drink' },
    ],
    salesOpen: '2026-09-15',
    about: 'Mira Vale returns to Iași with the Paper Lanterns show.',
    usual: [[180, 0], [178, 22], [150, 38], [120, 52], [100, 61], [93, 66], [60, 78], [30, 88], [14, 94], [0, 100]],
    actual: [[180, 0], [178, 14], [150, 25], [120, 33], [100, 938, 'tickets'], [93, 984, 'tickets']],
  },
  {
    key: 'kosta-tm', id: seedId('event-kosta-timisoara'), artist: 'kosta', title: null,
    venue: 'Sala Capitol', city: 'Timișoara', date: '2027-02-07', doors: '21:00', capacity: 1800, fee: 12,
    types: [
      { key: 'ga', label: 'General admission', capacity: 1500, price: 99, sold: 352, description: GA },
      { key: 'vip', label: 'VIP', capacity: 300, price: 169, sold: 44, description: 'Raised platform, fast entry' },
    ],
    salesOpen: '2026-10-01',
    about: 'KOSTA brings the Club Volta set to Timișoara.',
    usual: [[129, 0], [127, 15], [100, 28], [80, 40], [58, 51], [30, 70], [14, 84], [0, 100]],
    actual: [[129, 0], [127, 8], [100, 13], [80, 17], [58, 22]],
  },
  {
    key: 'northline-cluj', id: seedId('event-northline-cluj'), artist: 'the-northline', title: null,
    venue: 'BT Arena', city: 'Cluj', date: '2026-12-13', doors: '20:00', capacity: 4000, fee: 18,
    types: [
      { key: 'ga', label: 'General admission', capacity: 3200, price: 159, sold: 3090, description: GA },
      { key: 'golden', label: 'Golden circle', capacity: 600, price: 229, sold: 560, description: GOLD },
      { key: 'vip', label: 'VIP', capacity: 200, price: 329, sold: 190, description: 'Lounge, fast entry, 1 drink' },
    ],
    salesOpen: '2026-08-20',
    about: 'The hometown show of the Northbound tour.',
    usual: [[115, 0], [113, 32], [80, 52], [40, 68], [13, 84], [2, 95], [0, 100]],
    actual: [[115, 0], [113, 36], [80, 55], [40, 70], [13, 86], [2, 96]],
  },
];

export const eventByKey = (key: string) => {
  const e = EVENTS.find((x) => x.key === key);
  if (!e) throw new Error('unknown event ' + key);
  return e;
};

/** Fan app followers (SEED §5). Mira Vale gets a top-up so the Iași bundle audience is exactly 3,120. */
export const FOLLOWS: Record<ArtistKey, number> = { kosta: 9420, silva: 6300, 'the-northline': 8900, 'mira-vale': 1500 };
export const IASI_AUDIENCE = 3120;
export const FAN_COUNT = 48_200;
export const TIERS = { gold: 1940, silver: 8680 };

export const USER = {
  manager: seedId('user-manager'),
  scout: seedId('user-scout'),
  artistMira: seedId('user-artist-mira-vale'),
  fanDemo: seedId('user-fan-demo'),
};

export const ONBOARDING_STEPS = ['signed_via_scout', 'added_to_roster', 'artist_app_invite', 'streaming_data', 'fan_app_page', 'first_event'] as const;
