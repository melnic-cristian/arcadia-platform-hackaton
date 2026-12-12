import { View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { EventAnalytics } from '@contracts/management';
import { errorText, useApi } from '../lib/api';
import { useFilters } from '../lib/filters';
import { f, lei, num, pct } from '../lib/format';
import type { Nav, RootParamList } from '../nav';
import { AlertCard, ShowRow, STATUS } from '../ui/blocks';
import { Legend, LineChart } from '../ui/charts';
import { DiscoHost, useDisco } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { Button, Card, KpiGrid, KpiTile, Overline, Row, ScreenState, ShareRow, StatusBadge, T } from '../ui/ui';

/** Events list (no frame; same components as Overview). */
export function EventsScreen() {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const flt = useFilters();
  const q = useQuery({ queryKey: qk.management.events(flt.query), queryFn: () => api.m.events(flt.query) });
  const upcoming = q.data?.filter((e) => e.status !== 'past') ?? [];
  const past = q.data?.filter((e) => e.status === 'past') ?? [];
  const behind = upcoming.filter((e) => e.status === 'behind' || e.status === 'at_risk').length;
  return (
    <Screen title="Events" sub={q.data ? `${upcoming.length} upcoming${behind ? ` · ${behind} behind pace` : ''}` : 'Every ticketed show'} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}
      right={<Button small icon="plus" label="Add" onPress={() => nav.navigate('AddEvent')} />}>
      <FilterBar />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()} empty={q.data && !q.data.length ? 'No shows match these filters.' : null}>
        {upcoming.length ? <Overline>Upcoming · sell-through</Overline> : null}
        {upcoming.map((e) => <ShowRow key={e.id} e={e} />)}
        {past.length ? <Overline>Past shows</Overline> : null}
        {past.map((e) => <ShowRow key={e.id} e={e} />)}
      </ScreenState>
    </Screen>
  );
}

/** Event analytics (phone 15:3467) with Disco (15:3703). */
export function EventScreen() {
  const { id } = useRoute<RouteProp<RootParamList, 'Event'>>().params;
  const api = useApi();
  const q = useQuery({ queryKey: qk.management.event(id), queryFn: () => api.m.event(id) });
  const e = q.data;
  return (
    <DiscoHost scope={{ eventId: id }}>
      {(fab) => (
        <Screen back title={e ? `${e.event.artist} · ${e.event.city}` : 'Event'} sub={e?.subtitle} onRefresh={() => void q.refetch()} refreshing={q.isRefetching} overlay={fab}>
          <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>{e ? <Body e={e} /> : null}</ScreenState>
        </Screen>
      )}
    </DiscoHost>
  );
}

function Body({ e }: { e: EventAnalytics }) {
  const disco = useDisco();
  const ev = e.event;
  const s = STATUS[ev.status];
  const pace = e.alerts.find((a) => a.rule === 'pace_below');
  const pts = e.paceChart.points;
  const ticks = [0, 0.5, 1].map((t) => { const p = pts[Math.round(t * (pts.length - 1))]; return !p ? '' : p.daysOut <= 0 ? 'Show day' : p.daysOut < 14 ? `${p.daysOut} days` : `${Math.round(p.daysOut / 7)} weeks out`; });
  const slowest = [...e.ticketTypes].sort((a, b) => a.pct - b.pct)[0];
  const behind = e.kpis.pace.deltaPts;
  return (
    <>
      {pace ? (
        <Card tone="warning">
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <Icon name="warning" size={18} color={colors.warning} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="smallStrong">{behind != null && behind < 0 ? `Sales are ${Math.round(Math.abs(behind))} points behind the usual pace for a venue this size` : pace.title}</T>
              <T v="caption" color={colors.text}>{disco.count ? `Disco has ${disco.count} ${disco.count === 1 ? 'suggestion' : 'suggestions'} you can run from here.` : pace.detail}</T>
            </View>
          </Row>
          {disco.count ? <Button small label="Ask Disco" onPress={() => disco.open(pace)} /> : null}
        </Card>
      ) : null}
      {e.alerts.filter((a) => a !== pace).map((a) => <AlertCard key={a.key} a={a} />)}
      <KpiGrid>
        <KpiTile label="Sold" value={f.number(e.kpis.sold.value)} sub={`${pct(e.kpis.sold.pctOfCapacity)} of ${f.number(ev.capacity)}`} tone="good" />
        <KpiTile label="Forecast" value={pct(e.kpis.forecast.pct)} sub="on show day" tone={e.kpis.forecast.pct != null && e.kpis.forecast.pct < 80 ? 'danger' : 'good'} />
        <KpiTile label="Pace vs usual" value={pct(e.kpis.pace.pct)} sub={e.kpis.pace.deltaPts != null ? f.points(e.kpis.pace.deltaPts) : null} tone={e.kpis.pace.deltaPts != null && e.kpis.pace.deltaPts < 0 ? 'danger' : 'good'} />
        <KpiTile label="Ticket revenue" value={lei(e.kpis.revenue.value)} sub={`+${lei(e.kpis.revenue.last7)} this week`} tone="good" />
      </KpiGrid>
      <Card>
        <Row><T v="h3" style={{ flex: 1 }}>Sales pace with forecast</T><StatusBadge label={s.label} tone={s.tone} /></Row>
        <Legend items={[{ label: 'This show' }, { label: 'Usual', compare: true }]} />
        <LineChart max={100} series={[{ points: pts.map((p) => p.usual), compare: true, dashed: true, name: 'Usual' }, { points: pts.map((p) => p.forecast), color: colors.warning, dashed: true, name: 'Forecast' }, { points: pts.map((p) => p.actual), name: 'This show' }]}
          labels={pts.map((p) => (p.daysOut === 0 ? 'Show day' : `${p.daysOut} days out · ${f.dateMedium(p.date)}`))} format={(v) => `${pct(v)} sold`}
          ticks={ticks} note={e.kpis.forecast.pct != null ? `Forecast: ${pct(e.kpis.forecast.pct)} sold on show day if nothing changes` : null} />
        <T v="micro">Last 7 days: {num(e.last7.tickets)} tickets{e.last7.usual != null ? ` · usual for this stage: ${num(e.last7.usual)}` : ''}.</T>
      </Card>
      <Card><T v="overline">By ticket type</T>{e.ticketTypes.map((t) => <ShareRow key={t.key} label={`${t.label} · ${lei(t.priceLei)}`} pct={t.pct} value={`${f.number(t.sold)} / ${f.number(t.capacity)}`} tone={t === slowest && t.pct < 35 ? 'warning' : 'accent'} />)}</Card>
      <Card>
        <T v="overline">Buyers by Fan app tier</T>
        {e.buyersByTier.tiers.map((t) => <ShareRow key={t.tier} label={t.tier === 'Fan' ? 'Fan / new' : t.tier} pct={t.pct} value={`${pct(t.pct)} · ${num(t.buyers)} fans`} />)}
        <T v="micro">{num(e.buyersByTier.matched)} of {num(e.buyersByTier.total)} buyers matched to a Fan app account by e-mail.</T>
      </Card>
      <Card>
        <T v="overline">Top streaming cities</T>
        {e.streamingCities.cities.map((c) => <ShareRow key={c.city} label={`${c.rank}. ${c.city}${c.isEventCity ? ' · this show' : ''}`} pct={c.sharePct} value={num(c.listeners)} tone={c.isEventCity ? 'accent' : 'good'} />)}
        <T v="micro">{e.streamingCities.source}</T>
      </Card>
    </>
  );
}
