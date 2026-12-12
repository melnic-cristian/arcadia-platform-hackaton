import { format } from '@client';
import type { Delta } from '@contracts/management';

export const f = format;
export const lei = (n: number) => format.lei(n, { compact: Math.abs(n) >= 10_000 });
export const num = (n: number) => (Math.abs(n) >= 10_000 ? format.compact(n) : format.number(n));
export const pct = (n: number | null | undefined, digits = 0) => (n == null || Number.isNaN(n) ? '—' : format.percent(n, digits));

/** "+14% vs last month" from a Delta; null when there is nothing to compare with. */
export function deltaText(d: Delta, prevLabel: string | null | undefined): string | null {
  if (d.deltaPct == null) return null;
  return `${format.signedPercent(d.deltaPct)}${prevLabel ? ` vs ${prevLabel}` : ''}`;
}
export const toneOf = (n: number | null | undefined) => (n == null ? '' : n > 0 ? 'good' : n < 0 ? 'danger' : '');

const TZ = 'Europe/Bucharest';
export const fmtDate = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(new Date(iso));
export const dayMonth = (iso: string) => fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short' });
export const dateTime = (iso: string) => fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** "2 h", "Yesterday", "3 days" — relative to the demo "now" the API reports. */
export function ago(iso: string, nowIso?: string): string {
  const now = nowIso ? new Date(nowIso).getTime() : Date.now();
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${Math.max(1, mins)} min`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : d < 7 ? `${d} days` : `${Math.round(d / 7)} w`;
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** "+180 to 240 tickets", or "+400 tickets" when the range collapses (capped). */
export const range = (low: number, high: number, unit: string) => (low === high ? `+${num(low)} ${unit}` : `+${num(low)} to ${num(high)} ${unit}`);
