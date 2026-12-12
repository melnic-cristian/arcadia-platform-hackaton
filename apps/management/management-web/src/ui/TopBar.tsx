import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi } from '../lib/api';
import { dayMonth } from '../lib/format';
import { Icon } from './icons';

/** "Search artists, events" over the filter options the API already gives (there is no search endpoint; fans are never searchable). */
export function Search() {
  const api = useApi();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2 || !opts.data) return [];
    const artists = opts.data.artists.filter((a) => a.name.toLowerCase().includes(t)).map((a) => ({ key: a.id, title: a.name, sub: 'Artist · Roster', to: `/roster?artists=${a.id}` }));
    const events = opts.data.events.filter((e) => [e.label, e.city, e.venue].some((v) => v.toLowerCase().includes(t)))
      .map((e) => ({ key: e.id, title: e.label, sub: `${dayMonth(e.startsAt)} · ${e.venue}`, to: `/events/${e.id}` }));
    return [...artists, ...events].slice(0, 8);
  }, [q, opts.data]);
  return (
    <div className="search">
      <Icon name="search" size={14} />
      <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { navigate(results[0].to); setQ(''); } }}
        placeholder="Search artists, events" aria-label="Search artists, events" />
      {open && q.trim().length >= 2 ? (
        <div className="results">
          {results.length ? results.map((r) => (
            <Link key={r.key} to={r.to} onClick={() => setQ('')}><span className="small-strong">{r.title}</span><span className="micro">{r.sub}</span></Link>
          )) : <p className="small" style={{ color: 'var(--muted)' }}>Nothing found for “{q.trim()}”.</p>}
        </div>
      ) : null}
    </div>
  );
}

export function TopActions({ children }: { children?: ReactNode }) {
  return <div className="top-actions">{children}<Search /></div>;
}

/** "Ticket sales · View 1 of 6" (Figma Shared/View switcher). */
export function ViewSwitcher({ label, index, total, onPrev, onNext }: { label: string; index: number; total: number; onPrev: () => void; onNext: () => void }) {
  return (
    <div className="switcher">
      <button type="button" aria-label="Previous view" onClick={onPrev}><Icon name="prev" size={16} /></button>
      <div className="label"><span className="small-strong">{label}</span><span className="micro">View {index + 1} of {total}</span></div>
      <button type="button" aria-label="Next view" onClick={onNext}><Icon name="next" size={16} /></button>
    </div>
  );
}
