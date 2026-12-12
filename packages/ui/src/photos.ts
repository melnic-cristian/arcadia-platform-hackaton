import kostaCover from '../images/artists/kosta-cover.jpg';
import kosta from '../images/artists/kosta.jpg';
import miraValeCover from '../images/artists/mira-vale-cover.jpg';
import miraVale from '../images/artists/mira-vale.jpg';
import northlineCover from '../images/artists/northline-cover.jpg';
import northline from '../images/artists/northline.jpg';
import silvaCover from '../images/artists/silva-cover.jpg';
import silva from '../images/artists/silva.jpg';
import kostaBuc from '../images/events/kosta-buc.jpg';
import kostaTm from '../images/events/kosta-tm.jpg';
import miraBuc from '../images/events/mira-buc.jpg';
import miraIasi from '../images/events/mira-iasi.jpg';
import northlineBuc from '../images/events/northline-buc.jpg';
import northlineCluj from '../images/events/northline-cluj.jpg';
import silvaBuc from '../images/events/silva-buc.jpg';
import kostaClubVolta from '../images/releases/kosta-club-volta.jpg';
import miraPaperLanterns from '../images/releases/mira-vale-paper-lanterns.jpg';
import northlineNorthbound from '../images/releases/northline-northbound.jpg';
import silvaAshAndLinden from '../images/releases/silva-ash-and-linden.jpg';

/**
 * Artist photos (portrait, square), shared by every app until the API serves them (artists.photo_url exists, unused).
 * Keyed by artist id; the ids are the seed ids, the same in every environment. Files: packages/ui/images/artists/.
 * Prompts and sizes: docs/design/fan/photo-packs.md.
 */
const ARTIST_PHOTOS: Record<string, string | number> = {
  'e57eb7bb-bbc1-dfb9-de5e-39e9334fe9a2': miraVale, // Mira Vale
  '65a4a81a-78a0-1411-a058-582326cff793': kosta, // KOSTA
  '0865c979-a7d6-37be-8e35-5c03f0c1e08c': silva, // SILVA
  '7f1e5821-86bf-1764-f539-26a0a1bad6af': northline, // The Northline
};

/** Wide 2:1 header of the artist page. */
const ARTIST_COVERS: Record<string, string | number> = {
  'e57eb7bb-bbc1-dfb9-de5e-39e9334fe9a2': miraValeCover, // Mira Vale
  '65a4a81a-78a0-1411-a058-582326cff793': kostaCover, // KOSTA
  '0865c979-a7d6-37be-8e35-5c03f0c1e08c': silvaCover, // SILVA
  '7f1e5821-86bf-1764-f539-26a0a1bad6af': northlineCover, // The Northline
};

/** Square cover of the artist's latest release, by artist id (the API gives the release without an id). */
const RELEASE_COVERS: Record<string, string | number> = {
  'e57eb7bb-bbc1-dfb9-de5e-39e9334fe9a2': miraPaperLanterns, // Mira Vale · Paper Lanterns
  '65a4a81a-78a0-1411-a058-582326cff793': kostaClubVolta, // KOSTA · Club Volta
  '0865c979-a7d6-37be-8e35-5c03f0c1e08c': silvaAshAndLinden, // SILVA · Ash & Linden
  '7f1e5821-86bf-1764-f539-26a0a1bad6af': northlineNorthbound, // The Northline · Northbound
};

/** Event photo or poster (16:9), by event id. */
const EVENT_PHOTOS: Record<string, string | number> = {
  '11111111-1111-4111-8111-111111111111': miraBuc, // Mira Vale · Arena Hall, București · Tour closing night
  '9be1a377-37bf-53e8-6ca7-9fea6d695545': miraIasi, // Mira Vale · Sala Polivalentă, Iași · Spring show
  '33333333-3333-4333-8333-333333333333': kostaBuc, // KOSTA · Club Volta, București
  '7d7099ca-cc15-85b0-9639-317c9e304d09': kostaTm, // KOSTA · Sala Capitol, Timișoara
  '22222222-2222-4222-8222-222222222222': silvaBuc, // SILVA · Sala Mare, București · Winter show
  '7e750888-248d-1ea0-9c6c-28dd5d1514fa': northlineCluj, // The Northline · BT Arena, Cluj
  '44444444-4444-4444-8444-444444444444': northlineBuc, // The Northline · Arena Hall, București
};

const pick = (map: Record<string, string | number>, id: string | null | undefined) => (id ? map[id] ?? null : null);
export const artistCover = (artistId: string | null | undefined) => pick(ARTIST_COVERS, artistId);
export const releaseCover = (artistId: string | null | undefined) => pick(RELEASE_COVERS, artistId);
export const eventPhoto = (eventId: string | null | undefined) => pick(EVENT_PHOTOS, eventId);

/** The artist's portrait, or null when there is none yet (callers show initials). */
export function artistPhoto(artistId: string | null | undefined): string | number | null {
  return artistId ? ARTIST_PHOTOS[artistId] ?? null : null;
}

/** For React Native <Image source>: Metro gives an asset number, Vite a URL. */
export function imageSource(photo: string | number): { uri: string } | number {
  return typeof photo === 'string' ? { uri: photo } : photo;
}
