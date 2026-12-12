import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, useApi } from '../lib/api';
import { useFilters } from '../lib/filters';
import { deltaText, f, lei, pct, toneOf } from '../lib/format';
import { AlertCard, NewsCard, ShowRow } from '../ui/blocks';
import { Legend, LineChart, pickTicks } from '../ui/charts';
import { DiscoHost } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { Card, KpiGrid, KpiTile, Overline, Row, ScreenState, T } from '../ui/ui';
import { ChannelsView, ReleasesView, SongsChannel, YouTubeView } from './Analytics';

const VIEWS = [
  { key: 'sales', label: 'Ticket sales', sub: 'All ticketed shows' },
  { key: 'channels', label: 'All channels', sub: 'Streaming across channels' },
  { key: 'releases', label: 'Releases', sub: 'Releases from the last 90 days' },
  { key: 'spotify', label: 'Spotify', sub: 'Songs on Spotify' },
  { key: 'apple', label: 'Apple Music', sub: 'Songs on Apple Music' },
  { key: 'youtube', label: 'YouTube', sub: 'Videos and Shorts' },
] as const;

/** Overview (phone 15:2938, analytics views 27:5053 … 28:5491) with the "View n of 6" switcher. */
export function OverviewScreen() {
  const api = useApi();
  const [idx, setIdx] = useState(0);
  const view = VIEWS[idx]!;
  const alerts = useQuery({ queryKey: qk.management.alerts(), queryFn: () => api.m.alerts(), staleTime: 30_000 });
  const go = (d: number) => setIdx((i) => (i + d + VIEWS.length) % VIEWS.length);
  return (
    <DiscoHost scope={{}} alerts={view.key === 'sales' ? alerts.data?.filter((a) => a.templateIds.length) : []}>
      {(fab) => (
        <Screen title="Overview" sub={view.sub} overlay={fab}>
          <Row style={{ alignSelf: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 6, gap: 10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous view" onPress={() => go(-1)} style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name="prev" size={16} color={colors.text} /></Pressable>
            <View style={{ width: 120, alignItems: 'center' }}><T v="smallStrong">{view.label}</T><T v="micro">View {idx + 1} of {VIEWS.length}</T></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Next view" onPress={() => go(1)} style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}><Icon name="next" size={16} color={colors.text} /></Pressable>
          </Row>
          {view.key === 'sales' ? <SalesView /> : null}
          {view.key === 'channels' ? <ChannelsView /> : null}
          {view.key === 'releases' ? <ReleasesView /> : null}
          {view.key === 'spotify' ? <SongsChannel channel="spotify" /> : null}
          {view.key === 'apple' ? <SongsChannel channel="apple_music" /> : null}
          {view.key === 'youtube' ? <YouTubeView /> : null}
        </Screen>
      )}
    </DiscoHost>
  );
}

function SalesView() {
  const api = useApi();
  const flt = useFilters();
  const q = useQuery({ queryKey: qk.management.overview(flt.query), queryFn: () => api.m.overviewSales(flt.query) });
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const d = q.data;
  const cum = (xs: (number | null)[]) => { let s = 0; return xs.map((v) => (v == null ? null : (s += v))); };
  return (
    <>
      <FilterBar />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {d ? (
          <>
            <KpiGrid>
              <KpiTile label="Ticket revenue" value={lei(d.kpis.ticketRevenue.value)} sub={deltaText(d.kpis.ticketRevenue, null)} tone={toneOf(d.kpis.ticketRevenue.deltaPct)} />
              <KpiTile label="Tickets sold" value={f.number(d.kpis.ticketsSold.value)} sub={deltaText(d.kpis.ticketsSold, null)} tone={toneOf(d.kpis.ticketsSold.deltaPct)} />
              <KpiTile label="Add-on revenue" value={lei(d.kpis.addonRevenue.value)} sub={`${deltaText(d.kpis.addonRevenue, null) ?? ''} · Fan app`} tone={toneOf(d.kpis.addonRevenue.deltaPct)} />
              <KpiTile label="Behind pace" value={`${d.kpis.showsBehindPace.value} ${d.kpis.showsBehindPace.value === 1 ? 'show' : 'shows'}`} sub={d.kpis.showsBehindPace.cities.join(', ') || 'None'} tone={d.kpis.showsBehindPace.value ? 'danger' : 'good'} />
            </KpiGrid>
            <Overline>Needs action</Overline>
            {d.needsAction.length ? d.needsAction.map((a) => <AlertCard key={a.key} a={a} />) : <Card><T v="small" color={colors.muted}>Nothing needs action. Every show is on pace.</T></Card>}
            <Overline>Upcoming</Overline>
            {d.upcoming.length ? d.upcoming.map((e) => <ShowRow key={e.id} e={e} />) : <Card><T v="small" color={colors.muted}>No upcoming shows match these filters.</T></Card>}
            <Card>
              <T v="h3">Ticket revenue · {d.filters.label.toLowerCase()}</T>
              <Legend items={[{ label: d.filters.label }, ...(d.filters.prevLabel ? [{ label: d.filters.prevLabel.replace(/^vs /, ''), compare: true }] : [])]} />
              <LineChart series={[{ points: cum(d.revenueChart.series.map((p) => p.previous)), compare: true, dashed: true, name: d.filters.prevLabel?.replace(/^vs /, '') ?? 'Before' }, { points: cum(d.revenueChart.series.map((p) => p.current)), name: d.filters.label }]} labels={d.revenueChart.series.map((p) => p.label)} format={lei} ticks={pickTicks(d.revenueChart.series.map((p) => p.label), 3)} />
            </Card>
            <Overline>News, analysed by AI</Overline>
            {d.news.slice(0, 3).map((n) => <NewsCard key={n.id} n={n} now={opts.data?.now} />)}
            <T v="caption" style={{ textAlign: 'center' }}>{d.footnote}</T>
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

export const pctOrDash = pct;
