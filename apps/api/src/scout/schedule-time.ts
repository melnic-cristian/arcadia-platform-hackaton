/** "06:00,18:00" → seconds after midnight, sorted. Entries that are not HH:MM are ignored. */
export function parseTimes(list: string): number[] {
  const out = new Set<number>();
  for (const part of list.split(',')) {
    const m = part.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (m) out.add(Number(m[1]) * 3600 + Number(m[2]) * 60);
  }
  return [...out].sort((a, b) => a - b);
}

/** Seconds until the next of `times`. A time less than a minute away counts as tomorrow's, so a run never fires twice. */
export function secondsUntilNext(sinceMidnight: number, times: number[]): number | null {
  if (!times.length) return null;
  return Math.min(...times.map((t) => {
    const d = (t - sinceMidnight + 86_400) % 86_400;
    return d < 60 ? d + 86_400 : d;
  }));
}

/** Seconds since midnight in Europe/Bucharest. */
export function bucharestSinceMidnight(now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') * 3600 + get('minute') * 60 + get('second');
}
