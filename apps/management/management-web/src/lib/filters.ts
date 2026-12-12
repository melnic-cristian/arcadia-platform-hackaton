import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { FiltersQuery } from '@contracts/management';

export type Period = NonNullable<FiltersQuery['period']>;
export const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'This quarter' },
  { value: '28d', label: 'Last 28 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'custom', label: 'Custom' },
  { value: 'sales_window', label: 'Sales window' },
];
export const periodLabel = (p: Period | undefined, from?: string, to?: string) =>
  p === 'custom' && from && to ? `${from} – ${to}` : PERIODS.find((x) => x.value === p)?.label ?? 'This month';

/** Global filters (workstream §3): period, artists, events, kept in the URL so links and reloads keep them. */
export function useFilters(defaults: Partial<{ period: Period }> = {}) {
  const [params, setParams] = useSearchParams();
  const period = (params.get('period') as Period | null) ?? defaults.period ?? 'month';
  const from = params.get('from') ?? undefined;
  const to = params.get('to') ?? undefined;
  const artists = useMemo(() => (params.get('artists') ?? '').split(',').filter(Boolean), [params]);
  const events = useMemo(() => (params.get('events') ?? '').split(',').filter(Boolean), [params]);

  const query = useMemo<Partial<FiltersQuery>>(() => {
    const q: Partial<FiltersQuery> = { period };
    if (period === 'custom' && from && to) { q.from = from; q.to = to; }
    if (artists.length) q.artists = artists.join(',');
    if (events.length) q.events = events.join(',');
    return q;
  }, [period, from, to, artists, events]);

  const set = useCallback((next: Partial<{ period: Period; from: string | null; to: string | null; artists: string[]; events: string[] }>) => {
    setParams((p) => {
      const n = new URLSearchParams(p);
      const put = (k: string, v: string | null | undefined) => (v ? n.set(k, v) : n.delete(k));
      if (next.period !== undefined) put('period', next.period === (defaults.period ?? 'month') ? null : next.period);
      if (next.from !== undefined) put('from', next.from);
      if (next.to !== undefined) put('to', next.to);
      if (next.artists !== undefined) put('artists', next.artists.join(','));
      if (next.events !== undefined) put('events', next.events.join(','));
      return n;
    }, { replace: true });
  }, [setParams, defaults.period]);

  const active = (period !== (defaults.period ?? 'month') ? 1 : 0) + (artists.length ? 1 : 0) + (events.length ? 1 : 0);
  return { period, from, to, artists, events, query, set, active };
}
