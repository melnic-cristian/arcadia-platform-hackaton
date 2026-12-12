import { createHmac } from 'node:crypto';
import { config } from '../core/config';

// SCOUT-DATA §3.1. Deterministic: the same real artist always gets the same fictional name, city and titles.
// Nothing here ever sees or returns a real name.

const FIRST = ['Ilinca', 'Ada', 'Tudor', 'Mara', 'Radu', 'Irina', 'Sorin', 'Ioana', 'Vlad', 'Daria', 'Matei', 'Alina', 'Petra', 'Luca', 'Sabina', 'Victor', 'Nora', 'Emil', 'Ruxandra', 'Doru', 'Elena', 'Cezar', 'Silvia', 'Andrei'];
const LAST = ['Sava', 'Rusu', 'Vâlcu', 'Munteanu', 'Lungu', 'Ceban', 'Moraru', 'Pârvu', 'Toma', 'Ursu', 'Dima', 'Neagu', 'Cojocaru', 'Bălan', 'Stoica', 'Rotaru', 'Mihai', 'Botnari', 'Croitoru', 'Enache'];
const BAND_A = ['Lumen', 'Petrol', 'Neon', 'Static', 'Paper', 'Glass', 'Velvet', 'Amber', 'Copper', 'Silent', 'Hollow', 'Northern', 'Salt', 'Echo', 'Low', 'Pale', 'Iron', 'Linden', 'Kiosk', 'Delta'];
const BAND_B = ['Drift', 'Bloom', 'Harbor', 'Avenue', 'Lanterns', 'Season', 'Motel', 'Signal', 'Garden', 'Tides', 'Radio', 'Arcade', 'Field', 'Parade', 'Club', 'Coast', 'Room', 'Ritual', 'Summer', 'Weather'];
const MONO = ['NORVA', 'MAVIK', 'SELIN', 'KORA', 'VESNA', 'ODRA', 'TALIN', 'RIVA', 'ZENO', 'LIRA', 'ARDEN', 'MILO'];
const CITIES: Record<string, string[]> = {
  RO: ['București', 'Cluj-Napoca', 'Iași', 'Timișoara', 'Brașov', 'Constanța', 'Sibiu', 'Oradea', 'Craiova', 'Galați'], MD: ['Chișinău', 'Bălți', 'Cahul', 'Orhei', 'Ungheni'],
  GB: ['London', 'Manchester', 'Birmingham'], DE: ['Berlin', 'München', 'Köln'], IT: ['Milano', 'Roma', 'Torino'], ES: ['Madrid', 'Barcelona', 'Valencia'], FR: ['Paris', 'Lyon'],
};
const TITLE_A = ['Neon', 'Glass', 'Low', 'Late', 'Paper', 'Winter', 'Static', 'Night', 'Salt', 'Amber', 'Quiet', 'Cold'];
const TITLE_B = ['Hours', 'Tide', 'Bus', 'Prut', 'Lights', 'Rooms', 'Rain', 'Signals', 'Streets', 'Water', 'Window', 'Season'];

export type ArtistKind = 'solo' | 'band' | 'unknown';
export interface Pseudonym { pseudonym: string; initials: string; city: string; country: string; regionTag: 'RO' | 'MD' | 'diaspora'; kind: ArtistKind }

const secret = (): string => config().SCOUT_PSEUDONYM_SECRET ?? `scout:${config().JWT_SECRET}`;
const hmac = (text: string, key = secret()): Buffer => createHmac('sha256', key).update(text).digest();
const pick = <T>(list: T[], h: Buffer, offset: number): T => list[h.readUInt16BE(offset) % list.length];

export function pseudonymFor(provider: string, externalId: string, kind: ArtistKind, country: string | undefined, attempt = 0, key?: string): Pseudonym {
  const h = hmac(`${provider}:${externalId}:${attempt}`, key);
  const cc = (country ?? 'RO').toUpperCase();
  const third = h[0] % 3;
  const style = kind === 'solo' ? 'person' : kind === 'band' ? (third === 0 ? 'mono' : 'band') : (['person', 'band', 'mono'] as const)[h[13] % 3];
  const name = style === 'person' ? `${pick(FIRST, h, 1)} ${pick(LAST, h, 3)}` : style === 'band' ? `${pick(BAND_A, h, 5)} ${pick(BAND_B, h, 7)}` : pick(MONO, h, 9);
  const words = name.split(' ');
  return {
    pseudonym: name, initials: (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase(),
    city: pick(CITIES[cc] ?? CITIES.GB, h, 11), country: cc, regionTag: cc === 'RO' ? 'RO' : cc === 'MD' ? 'MD' : 'diaspora', kind,
  };
}

export function releaseTitle(provider: string, externalId: string, index: number, key?: string): string {
  const h = hmac(`${provider}:${externalId}:release:${index}`, key);
  return `${pick(TITLE_A, h, 1)} ${pick(TITLE_B, h, 3)}`;
}

/** Last line of defence for anything contact-like. */
export function mask(value: string): string {
  const v = value.trim();
  if (v.includes('@') && !v.startsWith('@')) return `${v[0]}•••••@•••${v.slice(v.lastIndexOf('.'))}`;
  return v.length <= 4 ? '•••' : `${v.slice(0, 2)}•••${v.slice(-2)}`;
}
