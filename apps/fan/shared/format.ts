const TZ = 'Europe/Bucharest';
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);

/** "Sat 20 Dec" */
export const dayShort = (iso: string) => {
  const d = new Date(iso);
  return `${fmt(d, { weekday: 'short' })} ${fmt(d, { day: 'numeric' })} ${fmt(d, { month: 'short' })}`;
};
/** "Saturday 20 December" */
export const dayLong = (iso: string) => {
  const d = new Date(iso);
  return `${fmt(d, { weekday: 'long' })} ${fmt(d, { day: 'numeric' })} ${fmt(d, { month: 'long' })}`;
};
/** "10 Oct 2026" from a date or ISO string */
export const dateMedium = (iso: string) => fmt(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso), { day: 'numeric', month: 'short', year: 'numeric' });

/** "2 min", "1 h", "Yesterday", "2 days", "1 week" (inbox style). */
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'Now';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  const days = Math.floor(s / 86400);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days`;
  const weeks = Math.floor(days / 7);
  return weeks === 1 ? '1 week' : `${weeks} weeks`;
}

/** "23 : 41 : 08", or null once it has passed. */
export function countdown(endIso: string, now = Date.now()): string | null {
  let s = Math.floor((new Date(endIso).getTime() - now) / 1000);
  if (s <= 0) return null;
  const h = Math.floor(s / 3600);
  // Longer than two days: "6 days 23 h" reads better than a 167-hour clock.
  if (h >= 48) return `${Math.floor(h / 24)} days ${h % 24} h`;
  s -= h * 3600;
  const m = Math.floor(s / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)} : ${pad(m)} : ${pad(s - m * 60)}`;
}
/** "ends in 24h", "ends in 3 days" */
export function endsIn(endIso: string, now = Date.now()): string {
  const h = Math.max(0, Math.round((new Date(endIso).getTime() - now) / 3600000));
  if (h < 1) return 'ends soon';
  if (h < 48) return `ends in ${h}h`;
  return `ends in ${Math.round(h / 24)} days`;
}

export const greeting = (now = new Date()) => {
  const h = Number(fmt(now, { hour: 'numeric', hourCycle: 'h23' }));
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const initials = (name: string) => {
  const w = name.replace(/^The\s+/i, '').split(/\s+/).filter(Boolean);
  return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? '?').slice(0, 2)).toUpperCase();
};
