import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, useApi } from '../lib/api';
import { useFilters } from '../lib/filters';
import { deltaText, f, lei, num, pct, toneOf } from '../lib/format';
import { AlertCard, NewsCard, ShowRow } from '../ui/blocks';
import { LineChart, pickTicks } from '../ui/charts';
import { DiscoHost } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { Shell } from '../ui/Shell';
import { TopActions, ViewSwitcher } from '../ui/TopBar';
import { KpiTile, Legend, Overline, PageHead, ScreenState } from '../ui/ui';
import { AppleView, ChannelsView, ReleasesView, SpotifyView, YouTubeView } from './Analytics';

export const VIEWS = [
  { key: 'sales', label: 'Ticket sales', sub: 'All ticketed shows · Arcadia Sound' },
  { key: 'channels', label: 'All channels', sub: 'Streaming across Spotify, Apple Music and YouTube' },
  { key: 'releases', label: 'Releases', sub: 'Releases from the last 90 days' },
  { key: 'spotify', label: 'Spotify', sub: 'Songs on Spotify' },
  { key: 'apple', label: 'Apple Music', sub: 'Songs on Apple Music and Shazam' },
  { key: 'youtube', label: 'YouTube', sub: 'Videos and Shorts' },
] as const;
export type ViewKey = (typeof VIEWS)[number]['key'];

/** Overview (Figma 12:161 + analytics views 25:4111 … 26:5033). The view is in the URL (?view=). */
export function OverviewPage() {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const alerts = useQuery({ queryKey: qk.management.alerts(), queryFn: () => api.m.alerts(), staleTime: 30_000 });
  const idx = Math.max(0, VIEWS.findIndex((v) => v.key === params.get('view')));
  const view = VIEWS[idx]!;
  const go = (d: number) => setParams((p) => {
    const n = new URLSearchParams(p);
    const next = VIEWS[(idx + d + VIEWS.length) % VIEWS.length]!.key;
    if (next === 'sales') n.delete('view'); else n.set('view', next);
    n.delete('song'); n.delete('release'); n.delete('video');
    return n;
  });
  return (
    <Shell>
      <DiscoHost scope={{}} alerts={view.key === 'sales' ? alerts.data?.filter((a) => a.templateIds.length) : []}>
        <div className="page">
          <PageHead title="Overview" sub={view.sub} right={<TopActions><ViewSwitcher label={view.label} index={idx} total={VIEWS.length} onPrev={() => go(-1)} onNext={() => go(1)} /></TopActions>} />
          {view.key === 'sales' ? <SalesView /> : null}
          {view.key === 'channels' ? <ChannelsView /> : null}
          {view.key === 'releases' ? <ReleasesView /> : null}
          {view.key === 'spotify' ? <SpotifyView /> : null}
          {view.key === 'apple' ? <AppleView /> : null}
          {view.key === 'youtube' ? <YouTubeView /> : null}
        </div>
      </DiscoHost>
    </Shell>
  );
}

function SalesView() {
  const api = useApi();
  const flt = useFilters();
  const q = useQuery({ queryKey: qk.management.overview(flt.query), queryFn: () => api.m.overviewSales(flt.query) });
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const d = q.data;
  const prev = d?.filters.prevLabel?.replace(/^vs /, '') ?? null;
  // The chart is cumulative ticket income over the period, against the period before.
  const cum = (xs: (number | null)[]) => { let s = 0; return xs.map((v) => (v == null ? null : (s += v))); };
  return (
    <>
      <FilterBar note={d?.footnote ?? 'Ticket income only · other revenue not tracked here'} />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {d ? (
          <>
            <div className="kpis five">
              <KpiTile label="Ticket revenue" value={lei(d.kpis.ticketRevenue.value)} sub={deltaText(d.kpis.ticketRevenue, null)} note={prev ? `vs ${prev}` : null} tone={toneOf(d.kpis.ticketRevenue.deltaPct)} />
              <KpiTile label="Tickets sold" value={f.number(d.kpis.ticketsSold.value)} sub={deltaText(d.kpis.ticketsSold, null)} note={prev ? `vs ${prev}` : null} tone={toneOf(d.kpis.ticketsSold.deltaPct)} />
              <KpiTile className="hide-phone" label="Avg. sell-through" value={pct(d.kpis.avgSellThrough.value)} sub={d.kpis.avgSellThrough.deltaPts != null ? f.points(d.kpis.avgSellThrough.deltaPts) : null} tone={toneOf(d.kpis.avgSellThrough.deltaPts)} />
              <KpiTile label="Add-on revenue (Fan app)" value={lei(d.kpis.addonRevenue.value)} sub={deltaText(d.kpis.addonRevenue, null)} note={prev ? `vs ${prev}` : null} tone={toneOf(d.kpis.addonRevenue.deltaPct)} />
              <KpiTile label="Shows behind pace" value={String(d.kpis.showsBehindPace.value)} sub={d.kpis.showsBehindPace.cities.join(', ') || 'None'} tone={d.kpis.showsBehindPace.value ? 'danger' : 'good'} />
            </div>
            <div className="cols">
              <div className="col">
                <div className="card">
                  <div className="card-head"><h3 className="h3">Ticket revenue · {d.filters.label.toLowerCase()}{prev ? ` vs ${prev}` : ''}</h3><Legend items={[{ label: d.filters.label }, ...(prev ? [{ label: cap(prev), compare: true }] : [])]} /></div>
                  {d.revenueChart.series.length ? (
                    <LineChart height={150}
                      series={[{ points: cum(d.revenueChart.series.map((p) => p.previous)), compare: true, dashed: true, name: prev ? cap(prev) : 'Before' }, { points: cum(d.revenueChart.series.map((p) => p.current)), name: d.filters.label }]}
                      labels={d.revenueChart.series.map((p) => p.label)} format={lei}
                      ticks={pickTicks(d.revenueChart.series.map((p) => p.label), 4)} note={d.revenueChart.note} />
                  ) : <p className="small" style={{ color: 'var(--muted)' }}>No ticket income in this period.</p>}
                </div>
                <Overline>Upcoming shows · sell-through</Overline>
                {d.upcoming.length ? d.upcoming.map((e) => <ShowRow key={e.id} e={e} />) : <div className="card empty"><p className="small">No upcoming shows match these filters.</p></div>}
              </div>
              <div className="col">
                <Overline>Needs action</Overline>
                {d.needsAction.length ? d.needsAction.map((a) => <AlertCard key={a.key} a={a} />) : <div className="card empty"><p className="small" style={{ color: 'var(--muted)' }}>Nothing needs action. Every show is on pace.</p></div>}
                <Overline>News, analysed by AI</Overline>
                {d.news.length ? d.news.map((n) => <NewsCard key={n.id} n={n} now={opts.data?.now} />) : <div className="card empty"><p className="small" style={{ color: 'var(--muted)' }}>No news about these artists in this period.</p></div>}
              </div>
            </div>
            {d.demoData ? <p className="caption subtle">Demo data · {num(d.upcoming.length)} upcoming shows</p> : null}
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
