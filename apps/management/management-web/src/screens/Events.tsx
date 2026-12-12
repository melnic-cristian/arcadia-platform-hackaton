import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { EventAnalytics } from '@contracts/management';
import { errorText, useApi } from '../lib/api';
import { useFilters } from '../lib/filters';
import { f, lei, num, pct } from '../lib/format';
import { AlertCard, ShowRow, STATUS } from '../ui/blocks';
import { LineChart } from '../ui/charts';
import { DiscoHost, useDisco } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { BackButton, Shell } from '../ui/Shell';
import { TopActions } from '../ui/TopBar';
import { Button, KpiTile, Legend, Overline, PageHead, ScreenState, ShareRow, StatusBadge } from '../ui/ui';
import { Icon } from '../ui/icons';
import { AddEventModal } from './AddEvent';

/** Events list (no frame; same components as Overview). */
export function EventsPage() {
  const api = useApi();
  const flt = useFilters();
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: qk.management.events(flt.query), queryFn: () => api.m.events(flt.query) });
  const upcoming = q.data?.filter((e) => e.status !== 'past') ?? [];
  const past = q.data?.filter((e) => e.status === 'past') ?? [];
  const behind = upcoming.filter((e) => e.status === 'behind' || e.status === 'at_risk').length;
  return (
    <Shell>
      <div className="page">
        <PageHead title="Events" sub={q.data ? `${upcoming.length} upcoming${behind ? ` · ${behind} behind pace` : ''}` : 'Every ticketed show'}
          right={<TopActions><Button inline onClick={() => setAdding(true)}><Icon name="plus" size={16} />Add event</Button></TopActions>} />
        <FilterBar />
        <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()} empty={q.data && !q.data.length ? 'No shows match these filters.' : null}>
          {upcoming.length ? <Overline>Upcoming · sell-through</Overline> : null}
          {upcoming.map((e) => <ShowRow key={e.id} e={e} />)}
          {past.length ? <Overline>Past shows</Overline> : null}
          {past.map((e) => <ShowRow key={e.id} e={e} />)}
        </ScreenState>
      </div>
      {adding ? <AddEventModal onClose={() => setAdding(false)} /> : null}
    </Shell>
  );
}

/** Event analytics + Disco (Figma 12:1082, phone 15:3467 / 15:3703). */
export function EventPage() {
  const { id = '' } = useParams();
  const api = useApi();
  const q = useQuery({ queryKey: qk.management.event(id), queryFn: () => api.m.event(id) });
  const e = q.data;
  return (
    <Shell>
      <DiscoHost scope={{ eventId: id }}>
        <div className="page">
          <PageHead left={<span className="show-phone"><BackButton fallback="/events" /></span>} title={e ? `${e.event.artist} · ${e.event.city}` : 'Event'} sub={e?.subtitle} demo={e?.demoData}
            right={<TopActions />} />
          <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
            {e ? <EventBody e={e} /> : null}
          </ScreenState>
        </div>
      </DiscoHost>
    </Shell>
  );
}

function EventBody({ e }: { e: EventAnalytics }) {
  const disco = useDisco();
  const ev = e.event;
  const s = STATUS[ev.status];
  const pace = e.alerts.find((a) => a.rule === 'pace_below');
  const pts = e.paceChart.points;
  const ticks = [0, 1 / 3, 2 / 3, 1].map((t) => {
    const p = pts[Math.round(t * (pts.length - 1))];
    if (!p) return '';
    return p.daysOut <= 0 ? 'Show day' : p.daysOut < 14 ? `${p.daysOut} days out` : `${Math.round(p.daysOut / 7)} weeks out`;
  });
  const slowest = [...e.ticketTypes].sort((a, b) => a.pct - b.pct)[0];
  const behindPts = e.kpis.pace.deltaPts;
  return (
    <>
      <FilterBar events={false} note={<>Ticket income only</>} />
      {pace ? (
        <div className="banner warning">
          <Icon name="warning" size={18} />
          <div className="grow stack-xs">
            <span className="small-strong">{behindPts != null && behindPts < 0 ? `Sales are ${Math.round(Math.abs(behindPts))} points behind the usual pace for a venue this size` : pace.title}</span>
            <span className="caption" style={{ color: 'var(--text)', opacity: 0.85 }}>{disco.count ? `Disco has ${disco.count} ${disco.count === 1 ? 'suggestion' : 'suggestions'} you can run from here.` : pace.detail}</span>
          </div>
          {disco.count ? <Button inline small onClick={() => disco.open(pace)}>Ask Disco</Button> : null}
        </div>
      ) : null}
      {e.alerts.filter((a) => a !== pace).map((a) => <AlertCard key={a.key} a={a} />)}
      <div className="kpis five">
        <KpiTile label="Tickets sold" value={f.number(e.kpis.sold.value)} sub={`${pct(e.kpis.sold.pctOfCapacity)} of ${f.number(ev.capacity)}`} tone="good" />
        <KpiTile label="Ticket revenue" value={lei(e.kpis.revenue.value)} sub={`+${lei(e.kpis.revenue.last7)} this week`} tone="good" />
        <KpiTile label="Pace vs usual" value={pct(e.kpis.pace.pct)} sub={e.kpis.pace.deltaPts != null ? f.points(e.kpis.pace.deltaPts) : 'No usual curve'} tone={e.kpis.pace.deltaPts != null && e.kpis.pace.deltaPts < 0 ? 'danger' : 'good'} />
        <KpiTile label="Forecast on show day" value={pct(e.kpis.forecast.pct)} sub={e.kpis.forecast.tickets != null ? `≈${f.number(e.kpis.forecast.tickets)} tickets` : null} tone={e.kpis.forecast.pct != null && e.kpis.forecast.pct < 80 ? 'warning' : 'good'} />
        <KpiTile label="Add-on attach (Fan app)" value={pct(e.kpis.addonAttach.pct)} sub={`${lei(e.kpis.addonAttach.revenue)} add-ons`} />
      </div>
      <div className="cols">
        <div className="col">
          <div className="card">
            <div className="card-head"><h3 className="h3">Sales pace with forecast</h3><Legend items={[{ label: 'This show' }, { label: 'Usual', compare: true }]} /></div>
            <LineChart height={160} max={100}
              series={[
                { points: pts.map((p) => p.usual), compare: true, dashed: true, name: 'Usual' },
                { points: pts.map((p) => p.forecast), color: 'var(--warning)', dashed: true, name: 'Forecast' },
                { points: pts.map((p) => p.actual), name: 'This show' },
              ]}
              labels={pts.map((p) => (p.daysOut === 0 ? 'Show day' : `${p.daysOut} days out · ${f.dateMedium(p.date)}`))} format={(v) => `${pct(v)} sold`}
              ticks={ticks} note={e.kpis.forecast.pct != null ? `Forecast: ${pct(e.kpis.forecast.pct)} sold on show day if nothing changes` : e.paceChart.note} />
            <p className="micro">Last 7 days: {num(e.last7.tickets)} tickets{e.last7.usual != null ? ` · usual for this stage: ${num(e.last7.usual)}` : ''}.</p>
          </div>
          <div className="card">
            <span className="overline">By ticket type</span>
            {e.ticketTypes.map((t) => (
              <ShareRow key={t.key} label={`${t.label} · ${lei(t.priceLei)}`} pct={t.pct} value={`${f.number(t.sold)} / ${f.number(t.capacity)}`} tone={t === slowest && t.pct < 35 ? 'warning' : 'accent'} />
            ))}
          </div>
        </div>
        <div className="col">
          <div className="card">
            <div className="card-head"><span className="overline">Show</span><StatusBadge label={s.label} tone={s.tone} /></div>
            <p className="small">{num(ev.sold)} of {num(ev.capacity)} sold · {ev.daysOut} days out</p>
          </div>
          <div className="card">
            <span className="overline">Buyers by Fan app tier</span>
            {e.buyersByTier.tiers.map((t) => <ShareRow key={t.tier} label={t.tier === 'Fan' ? 'Fan / new' : t.tier} pct={t.pct} value={`${pct(t.pct)} · ${num(t.buyers)} fans`} />)}
            <p className="micro">{num(e.buyersByTier.matched)} of {num(e.buyersByTier.total)} buyers matched to a Fan app account by e-mail · {num(e.buyersByTier.notInFanApp)} not in the Fan app.</p>
          </div>
          <div className="card">
            <span className="overline">Top streaming cities</span>
            {e.streamingCities.cities.map((c) => <ShareRow key={c.city} label={`${c.rank}. ${c.city}${c.isEventCity ? ' · this show' : ''}`} pct={c.sharePct} value={`${pct(c.sharePct)} · ${num(c.listeners)}`} tone={c.isEventCity ? 'accent' : 'good'} />)}
            <p className="micro">{e.streamingCities.source}</p>
          </div>
        </div>
      </div>
    </>
  );
}
