import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi } from '../lib/api';
import { PERIODS, periodLabel, useFilters, type Period } from '../lib/filters';
import { dayMonth } from '../lib/format';
import { Button, Check } from './ui';
import { Icon } from './icons';

type Panel = 'period' | 'artist' | 'event' | null;

/**
 * Global filters (Figma 12:885 desktop, 15:3190 phone): Filters button with a count, a chip per filter, a two-level
 * menu (desktop) or a sheet (phone). State lives in the URL (useFilters). `events` = show-based page.
 */
export function FilterBar({ events: withEvents = true, note, defaultPeriod }: { events?: boolean; note?: ReactNode; defaultPeriod?: Period }) {
  const api = useApi();
  const flt = useFilters({ period: defaultPeriod });
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [sheet, setSheet] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return undefined;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) { setMenu(false); setPanel(null); } };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [menu]);

  const artistNames = useMemo(() => flt.artists.map((id) => opts.data?.artists.find((a) => a.id === id)?.name).filter(Boolean) as string[], [flt.artists, opts.data]);
  const eventNames = useMemo(() => flt.events.map((id) => opts.data?.events.find((e) => e.id === id)).filter(Boolean).map((e) => `${e!.city}, ${dayMonth(e!.startsAt).replace(/^\w+ /, '')}`), [flt.events, opts.data]);
  const artistChip = artistNames.length === 0 ? 'All artists' : artistNames.length <= 2 ? artistNames.join(', ') : `${artistNames.length} artists`;
  const eventChip = eventNames.length === 0 ? 'All events' : eventNames.length === 1 ? `Event: ${eventNames[0]}` : `${eventNames.length} events`;
  const count = flt.active;
  const isPhone = () => window.matchMedia('(max-width: 767px)').matches;
  const openMenu = () => (isPhone() ? setSheet(true) : (setMenu(!menu), setPanel(null)));

  return (
    <div className="filterbar" ref={ref}>
      <button type="button" className="filter-btn" aria-expanded={menu || sheet} onClick={openMenu}>
        <Icon name="filter" size={16} />Filters{count ? <span className="count-dot">{count}</span> : null}
      </button>
      <span className="fchip on">{periodLabel(flt.period, flt.from, flt.to)}{flt.period !== (defaultPeriod ?? 'month') ? <button type="button" aria-label="Reset period" onClick={() => flt.set({ period: defaultPeriod ?? 'month', from: null, to: null })}><Icon name="close" size={12} /></button> : null}</span>
      <span className={`fchip ${artistNames.length ? 'on' : ''}`}>{artistChip}{artistNames.length ? <button type="button" aria-label="Clear artists" onClick={() => flt.set({ artists: [] })}><Icon name="close" size={12} /></button> : null}</span>
      {withEvents ? <span className={`fchip ${eventNames.length ? 'on' : ''}`}>{eventChip}{eventNames.length ? <button type="button" aria-label="Clear events" onClick={() => flt.set({ events: [] })}><Icon name="close" size={12} /></button> : null}</span> : null}
      {note ? <span className="note caption subtle">{note}</span> : null}

      {menu ? (
        <div className="popover menu" role="menu">
          <p className="overline" style={{ padding: '4px 8px' }}>Filter by</p>
          <MenuRow label="Period" value={periodLabel(flt.period, flt.from, flt.to)} on={panel === 'period'} onClick={() => setPanel('period')} />
          <MenuRow label="Artist" value={artistNames.length ? `${artistNames.length} selected` : 'All artists'} accent={artistNames.length > 0} on={panel === 'artist'} onClick={() => setPanel('artist')} />
          {withEvents ? <MenuRow label="Event" value={eventNames.length ? `${eventNames.length} selected` : 'All events'} accent={eventNames.length > 0} on={panel === 'event'} onClick={() => setPanel('event')} /> : null}
        </div>
      ) : null}
      {menu && panel ? (
        <div className="popover list">
          <ChoiceList panel={panel} flt={flt} opts={opts.data} onDone={() => { setMenu(false); setPanel(null); }} />
        </div>
      ) : null}
      {sheet ? <FilterSheet flt={flt} opts={opts.data} withEvents={withEvents} onClose={() => setSheet(false)} /> : null}
    </div>
  );
}

function MenuRow({ label, value, on, accent, onClick }: { label: string; value: string; on: boolean; accent?: boolean; onClick: () => void }) {
  return <button type="button" className={`item ${on ? 'on' : ''}`} onClick={onClick}><span>{label}</span><span className={`val ${accent ? 'accent' : ''}`}>{value}</span><Icon name="chev" size={14} /></button>;
}

type Flt = ReturnType<typeof useFilters>;
type Opts = Awaited<ReturnType<ReturnType<typeof useApi>['m']['filters']>> | undefined;

/** One filter's list: period (radio + custom dates) or artists/events (search + checkboxes, Apply · n). */
function ChoiceList({ panel, flt, opts, onDone }: { panel: Exclude<Panel, null>; flt: Flt; opts: Opts; onDone: () => void }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>(panel === 'artist' ? flt.artists : panel === 'event' ? flt.events : []);
  const [period, setPeriod] = useState<Period>(flt.period);
  const [from, setFrom] = useState(flt.from ?? '');
  const [to, setTo] = useState(flt.to ?? '');
  useEffect(() => { setPicked(panel === 'artist' ? flt.artists : panel === 'event' ? flt.events : []); setQ(''); }, [panel, flt.artists, flt.events]);

  if (panel === 'period') {
    return (
      <>
        <div className="scroll">
          {PERIODS.map((p) => (
            <button key={p.value} type="button" className="item" onClick={() => setPeriod(p.value)}><span className={`radio ${period === p.value ? 'on' : ''}`} />{p.label}</button>
          ))}
          {period === 'custom' ? (
            <div className="date-inputs">
              <input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} />
              <input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          ) : null}
          {period === 'sales_window' ? <p className="micro" style={{ padding: '4px 10px' }}>From the day each show went on sale until today.</p> : null}
        </div>
        <div className="foot">
          <button type="button" className="small" onClick={() => setPeriod('month')}>Reset</button>
          <Button inline small disabled={period === 'custom' && !(from && to)} onClick={() => { flt.set({ period, from: period === 'custom' ? from : null, to: period === 'custom' ? to : null }); onDone(); }}>Apply</Button>
        </div>
      </>
    );
  }
  const items = panel === 'artist'
    ? (opts?.artists ?? []).map((a) => ({ id: a.id, label: a.name, sub: a.status === 'signed' ? null : a.status }))
    : (opts?.events ?? []).filter((e) => !flt.artists.length || flt.artists.includes(e.artistId)).map((e) => ({ id: e.id, label: e.label, sub: dayMonth(e.startsAt) }));
  const shown = items.filter((i) => i.label.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <>
      <div className="search" style={{ width: '100%', marginBottom: 6 }}>
        <Icon name="search" size={14} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={panel === 'artist' ? 'Search artists' : 'Search events'} aria-label="Search" />
      </div>
      <div className="scroll">
        <button type="button" className="item" onClick={() => setPicked([])}><Check on={picked.length === 0} />{panel === 'artist' ? 'All artists' : 'All events'}</button>
        {shown.map((i) => (
          <button key={i.id} type="button" className="item" onClick={() => toggle(i.id)}>
            <Check on={picked.includes(i.id)} /><span className="grow" style={{ textAlign: 'left' }}>{i.label}</span>{i.sub ? <span className="micro">{i.sub}</span> : null}
          </button>
        ))}
      </div>
      <div className="foot">
        <button type="button" className="small" onClick={() => setPicked([])}>Reset</button>
        <Button inline small onClick={() => { flt.set(panel === 'artist' ? { artists: picked, events: flt.events.filter((id) => !picked.length || picked.includes(opts?.events.find((e) => e.id === id)?.artistId ?? '')) } : { events: picked }); onDone(); }}>
          Apply{picked.length ? ` · ${picked.length}` : ''}
        </Button>
      </div>
    </>
  );
}

function FilterSheet({ flt, opts, withEvents, onClose }: { flt: Flt; opts: Opts; withEvents: boolean; onClose: () => void }) {
  const [panel, setPanel] = useState<Panel>(null);
  const artistNames = flt.artists.map((id) => opts?.artists.find((a) => a.id === id)?.name).filter(Boolean);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet popover-sheet" role="dialog" aria-label="Filters" onClick={(e) => e.stopPropagation()}>
        <div className="grip" />
        {panel ? (
          <>
            <div className="row"><button type="button" className="icon-btn" aria-label="Back" onClick={() => setPanel(null)}><Icon name="back" size={16} /></button><h2 className="h2 grow">{panel === 'period' ? 'Period' : panel === 'artist' ? 'Artist' : 'Event'}</h2></div>
            <div className="sheet-list"><ChoiceList panel={panel} flt={flt} opts={opts} onDone={() => setPanel(null)} /></div>
          </>
        ) : (
          <>
            <div className="row"><h2 className="h2 grow">Filters</h2><button type="button" className="small-strong" onClick={() => flt.set({ period: 'month', from: null, to: null, artists: [], events: [] })}>Reset</button></div>
            <button type="button" className="sheet-row" onClick={() => setPanel('period')}><Icon name="calendar" /><span className="grow stack-xs"><span className="small-strong">Period</span><span className="caption">{periodLabel(flt.period, flt.from, flt.to)}</span></span><Icon name="chev" size={16} /></button>
            <button type="button" className="sheet-row" onClick={() => setPanel('artist')}><Icon name="star" /><span className="grow stack-xs"><span className="small-strong">Artist</span><span className={`caption ${artistNames.length ? 'accent' : ''}`}>{artistNames.length ? `${artistNames.length} selected · ${artistNames.join(', ')}` : 'All artists'}</span></span><Icon name="chev" size={16} /></button>
            {withEvents ? <button type="button" className="sheet-row" onClick={() => setPanel('event')}><Icon name="ticket" /><span className="grow stack-xs"><span className="small-strong">Event</span><span className="caption">{flt.events.length ? `${flt.events.length} selected` : 'All events'}</span></span><Icon name="chev" size={16} /></button> : null}
            <p className="micro">Each filter opens its own list. Applied filters show as chips at the top of every page.</p>
            <Button onClick={onClose}>Show results{flt.active ? ` · ${flt.active} ${flt.active === 1 ? 'filter' : 'filters'}` : ''}</Button>
          </>
        )}
      </div>
    </div>
  );
}
