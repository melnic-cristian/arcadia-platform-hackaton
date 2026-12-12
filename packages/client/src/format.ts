// Display formatters shared by every app (workstreams/platform §2.8). Money is integer lei.

const grouped = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Fixed digits without trailing decimal zeros: 2.50 → "2.5", 70 → "70" (never "7"). */
function trim(n: number, digits: number): string {
  const s = n.toFixed(digits);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

/** 41K, 2.41M, 984 */
export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) return trim(n / 1_000_000, 2) + 'M';
  if (a >= 100_000) return Math.round(n / 1000) + 'K';
  if (a >= 1000) return trim(n / 1000, 1) + 'K';
  return String(Math.round(n));
}

/** "1,240 lei", "927K lei", "2.52M lei" */
export function lei(n: number, opts: { compact?: boolean } = {}): string {
  if (opts.compact ?? Math.abs(n) >= 100_000) return `${compact(n)} lei`;
  return `${grouped(n)} lei`;
}

export function number(n: number): string {
  return grouped(n);
}

/** "+38%", "−4%", "0%" */
export function signedPercent(n: number, digits = 0): string {
  const v = trim(Math.abs(n), digits);
  if (Number(v) === 0) return '0%';
  return `${n > 0 ? '+' : '−'}${v}%`;
}

export function percent(n: number, digits = 0): string {
  return `${trim(n, digits)}%`;
}

/** "−38 pts", "+4 pts" */
export function points(n: number): string {
  const v = Math.round(Math.abs(n));
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${v} pts`;
}

const TZ = 'Europe/Bucharest';
const part = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(d);
const asDate = (v: string | Date) => (v instanceof Date ? v : new Date(v));

/** "Sat 14 March" */
export function dayLong(v: string | Date): string {
  const d = asDate(v);
  return `${part(d, { weekday: 'short' })} ${part(d, { day: 'numeric' })} ${part(d, { month: 'long' })}`;
}

/** "14 MAR" */
export function dayShort(v: string | Date): string {
  const d = asDate(v);
  return `${part(d, { day: 'numeric' })} ${part(d, { month: 'short' }).toUpperCase()}`;
}

/** "14 Mar 2027" */
export function dateMedium(v: string | Date): string {
  const d = asDate(v);
  return `${part(d, { day: 'numeric' })} ${part(d, { month: 'short' })} ${part(d, { year: 'numeric' })}`;
}

/** "20:00" */
export function time(v: string | Date): string {
  return part(asDate(v), { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** "2 h", "Yesterday", "3 d", then a date. `now` is the demo clock when the app has it. */
export function ago(v: string | Date, now: Date = new Date()): string {
  const ms = now.getTime() - asDate(v).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'Now';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'Yesterday';
  if (d < 7) return `${d} d`;
  return dayShort(v);
}

/** "0:42" */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
