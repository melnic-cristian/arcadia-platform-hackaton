import { config } from './config';

/** "Today" in every metric (ARCHITECTURE §7). */
export function demoNow(): Date {
  return new Date(config().DEMO_NOW);
}

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Local (Europe/Bucharest) calendar date of an instant, as YYYY-MM-DD. */
export function localDate(d: Date): string {
  return fmt.format(d);
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
}

/** The demo's calendar day (2026-12-12). */
export function demoToday(): string {
  return localDate(demoNow());
}

/** Last full day of seeded data (2026-12-11). */
export function lastDataDay(): string {
  return addDays(demoToday(), -1);
}
