import { format } from '@client';
import type { ScheduleItem } from '@contracts/artist';

// Display rules shared by the Artist website and the Artist phone app. No UI imports here.

export function changeText(n: number | null | undefined): string | null {
  if (n == null || Number.isNaN(n)) return null;
  return format.signedPercent(n, Number.isInteger(n) ? 0 : 1);
}

export function changeTone(text: string | null): 'good' | 'danger' | 'muted' {
  if (!text || text === '0%') return 'muted';
  if (text.startsWith('+')) return 'good';
  if (text.startsWith('−') || text.startsWith('-')) return 'danger';
  return 'muted';
}

const part = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', ...o }).format(new Date(iso));

type Place = { title: string; venue: string | null; city: string | null; kind?: string; status?: string };

const isFestival = (item: Place) => item.kind === 'festival' || item.status === 'festival';

/** "Arena Hall · București" on rows and cards. */
export function placeTitle(item: Place): string {
  if (isFestival(item)) return item.title.split(' · ')[0];
  if (item.venue && item.city) return `${item.venue} · ${item.city}`;
  return item.title;
}

/** "Iași · Sala Polivalentă" on the show page. */
export function showHeading(item: Place): string {
  if (isFestival(item)) return item.title.split(' · ')[0];
  if (item.city && item.venue) return `${item.city} · ${item.venue}`;
  return item.title;
}

export function scheduleMeta(item: ScheduleItem): string {
  const weekday = item.dateLabel.split(' ')[0] ?? item.dateLabel;
  if (item.status === 'not_on_sale' && item.onSaleAt) return `${weekday} · on sale ${part(item.onSaleAt, { day: 'numeric' })} ${part(item.onSaleAt, { month: 'short' })}`;
  if (item.status === 'festival') {
    const rest = item.title.includes(' · ') ? item.title.split(' · ').slice(1).join(' · ') : null;
    return [weekday, rest].filter(Boolean).join(' · ');
  }
  if (item.setTime) return `${weekday} · set ${item.setTime.split(/[–-]/)[0].trim()}`;
  return item.dateLabel;
}

export function soldLine(item: ScheduleItem): string {
  if (item.soldPct != null) return `${Math.round(item.soldPct)}% sold`;
  if (item.status === 'festival') return 'Festival';
  if (item.status === 'not_on_sale') return 'Not on sale';
  return item.statusLabel;
}

export function badgeLabel(item: ScheduleItem): string {
  return item.status === 'not_on_sale' ? 'Draft' : item.statusLabel;
}

export function badgeTone(status: ScheduleItem['status']): 'good' | 'warning' | 'accent' | 'muted' {
  if (status === 'on_track') return 'good';
  if (status === 'behind') return 'warning';
  if (status === 'sold_out') return 'accent';
  return 'muted';
}

export function inDaysLabel(days: number): string {
  if (days <= 0) return 'Today';
  if (days === 1) return 'In 1 day';
  return `In ${days} days`;
}

export function showDateParts(iso: string): { day: string; month: string } {
  return { day: part(iso, { day: 'numeric' }), month: part(iso, { month: 'short' }).toUpperCase() };
}

/** "Sun 14 March 2027" */
export function longWhen(iso: string): string {
  return `${format.dayLong(iso)} ${part(iso, { year: 'numeric' })}`;
}

export function newsTagTone(category: string): 'good' | 'accent' | 'muted' | 'danger' {
  if (category === 'positive') return 'good';
  if (category === 'promo') return 'accent';
  if (category === 'heads_up') return 'danger';
  return 'muted';
}

export const CHANNELS = [
  { id: 'all', label: 'All channels' },
  { id: 'spotify', label: 'Spotify' },
  { id: 'apple_music', label: 'Apple Music' },
  { id: 'youtube', label: 'YouTube' },
] as const;
export type ChannelId = (typeof CHANNELS)[number]['id'];
export const asChannel = (v: string | null | undefined): ChannelId => (CHANNELS.some((c) => c.id === v) ? (v as ChannelId) : 'all');

export const TONES = [
  { id: 'all', label: 'All' },
  { id: 'positive', label: 'Positive' },
  { id: 'promo', label: 'Promo' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'heads_up', label: 'Heads-up' },
] as const;
export type ToneId = (typeof TONES)[number]['id'];
export const asTone = (v: string | null | undefined): ToneId => (TONES.some((t) => t.id === v) ? (v as ToneId) : 'all');

export function nextShowMeta(show: { dayPlan: { time: string; title: string }[]; setTime: string | null; dateLabel: string }): string {
  const soundcheck = show.dayPlan.find((row) => /soundcheck/i.test(row.title));
  const set = show.dayPlan.find((row) => /your set/i.test(row.title));
  const setTime = set?.time ?? show.setTime?.split(/[–-]/)[0].trim();
  const meta = [soundcheck ? `Soundcheck ${soundcheck.time}` : null, setTime ? `set ${setTime}` : null].filter(Boolean).join(' · ');
  return meta || show.dateLabel;
}

export const ridersApproved = (riders: { status: string }[]) => riders.length > 0 && riders.every((r) => r.status === 'approved');
export const isHighlightTime = (title: string) => /soundcheck|your set/i.test(title);
