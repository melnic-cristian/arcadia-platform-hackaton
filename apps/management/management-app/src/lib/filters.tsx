import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { FiltersQuery } from '@contracts/management';

export type Period = NonNullable<FiltersQuery['period']>;
export const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' }, { value: 'week', label: 'This week' }, { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'This quarter' }, { value: '28d', label: 'Last 28 days' }, { value: '90d', label: 'Last 90 days' },
  { value: 'sales_window', label: 'Sales window' },
];
export const periodLabel = (p: Period) => PERIODS.find((x) => x.value === p)?.label ?? 'This month';

type State = { period: Period | null; artists: string[]; events: string[] };
const Ctx = createContext<{ state: State; set: (s: Partial<State>) => void } | null>(null);

/** Global filters (workstream §3): one set for the whole app, shown as chips on every page. */
export function FiltersProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ period: null, artists: [], events: [] });
  const value = useMemo(() => ({ state, set: (s: Partial<State>) => setState((x) => ({ ...x, ...s })) }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** `defaultPeriod` is the page's own default ("This week" on News, "Last 90 days" on Roster) until a period is chosen. */
export function useFilters(defaultPeriod: Period = 'month') {
  const c = useContext(Ctx);
  if (!c) throw new Error('Filters missing');
  const period = c.state.period ?? defaultPeriod;
  const query = useMemo<Partial<FiltersQuery>>(() => {
    const q: Partial<FiltersQuery> = { period };
    if (c.state.artists.length) q.artists = c.state.artists.join(',');
    if (c.state.events.length) q.events = c.state.events.join(',');
    return q;
  }, [period, c.state.artists, c.state.events]);
  const active = (c.state.period && c.state.period !== defaultPeriod ? 1 : 0) + (c.state.artists.length ? 1 : 0) + (c.state.events.length ? 1 : 0);
  return { period, defaultPeriod, artists: c.state.artists, events: c.state.events, query, set: c.set, active };
}
