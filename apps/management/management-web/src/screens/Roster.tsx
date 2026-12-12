import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { RosterView, Signings } from '@contracts/management';
import { SCOUT_URL } from '../config';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { f, initials, lei, num, pct } from '../lib/format';
import { FilterBar } from '../ui/Filters';
import { Shell } from '../ui/Shell';
import { TopActions } from '../ui/TopBar';
import { AiLine, Button, PageHead, ProgressBar, ScreenState } from '../ui/ui';
import { Icon } from '../ui/icons';
import { AddEventModal } from './AddEvent';
import { Avatar } from '../ui/Avatar';

type Row = RosterView['rows'][number];
type SortKey = 'name' | 'monthlyListeners' | 'growthPct' | 'upcomingShows' | 'avgSellThrough' | 'ticketRevenueLei' | 'followers' | 'newsTonePct' | 'lastRelease';
const COLS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Artist' }, { key: 'monthlyListeners', label: 'Monthly listeners' }, { key: 'growthPct', label: '30-day growth' },
  { key: 'upcomingShows', label: 'Upcoming shows' }, { key: 'avgSellThrough', label: 'Avg. sell-through' }, { key: 'ticketRevenueLei', label: 'Ticket revenue' },
  { key: 'followers', label: 'Fan app followers' }, { key: 'newsTonePct', label: 'News tone' }, { key: 'lastRelease', label: 'Last release' },
];
const value = (r: Row, k: SortKey): number | string => (k === 'name' ? r.name : k === 'lastRelease' ? r.lastRelease?.changePct ?? -1e9 : (r[k] as number | null) ?? -1e9);

/** Roster (Figma 14:3694 + new signing onboarding 46:5840, phone 46:6084). */
export function RosterPage() {
  const api = useApi();
  const flt = useFilters({ period: '90d' });
  const [params] = useSearchParams();
  const roster = useQuery({ queryKey: qk.management.roster(flt.query), queryFn: () => api.m.roster(flt.query) });
  const signings = useQuery({ queryKey: qk.management.signings, queryFn: () => api.m.signings() });
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'avgSellThrough', dir: -1 });
  const [panel, setPanel] = useState<string | null>(null);
  const [addFor, setAddFor] = useState<string | null>(null);
  const rows = useMemo(() => {
    const only = params.get('artists')?.split(',').filter(Boolean) ?? [];
    const list = (roster.data?.rows ?? []).filter((r) => !only.length || only.includes(r.id));
    const signed = list.filter((r) => r.onboarding);
    const rest = list.filter((r) => !r.onboarding).sort((a, b) => {
      const x = value(a, sort.key); const y = value(b, sort.key);
      return (typeof x === 'string' ? x.localeCompare(String(y)) : x - (y as number)) * sort.dir;
    });
    return [...rest, ...signed];
  }, [roster.data, sort, params]);
  const items = signings.data?.items ?? [];
  const open = items.find((s) => s.artistId === panel) ?? items[0] ?? null;
  return (
    <Shell>
      <div className="page">
        <PageHead title="Roster" sub={roster.data ? `${roster.data.rows.length} artists · compare ticket performance side by side` : 'Compare your artists side by side'} demo={roster.data?.demoData} right={<TopActions />} />
        {items.map((s) => (
          <button key={s.artistId} type="button" className="banner accent" onClick={() => setPanel(s.artistId)} style={{ textAlign: 'left' }}>
            <Icon name="user" size={18} />
            <div className="grow stack-xs"><span className="small-strong">New signing from Talent scout: {s.name}</span><span className="caption">{s.banner}</span></div>
            <Icon name="chev" size={16} />
          </button>
        ))}
        <FilterBar events={false} defaultPeriod="90d" />
        <ScreenState loading={roster.isPending} error={roster.isError ? errorText(roster.error) : null} onRetry={() => void roster.refetch()} empty={roster.data && !rows.length ? 'No artists match these filters.' : null}>
          <div className={open ? 'cols' : ''}>
            <div className="col">
              <div className="table-wrap">
                <table className="data">
                  <thead><tr>{COLS.map((c) => (
                    <th key={c.key} className={sort.key === c.key ? 'sorted' : ''} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? (s.dir === 1 ? -1 : 1) : c.key === 'name' ? 1 : -1 }))}>{c.label}{sort.key === c.key ? <Icon name="down" size={12} /> : null}</button>
                    </th>
                  ))}</tr></thead>
                  <tbody>{rows.map((r) => <RosterRow key={r.id} r={r} onOpen={r.onboarding ? () => setPanel(r.id) : undefined} />)}</tbody>
                </table>
              </div>
              {roster.data?.insights.bullets.length ? (
                <div className="card">{roster.data.insights.bullets.map((b) => <AiLine key={b}>{b}</AiLine>)}<span className="micro">{roster.data.insights.label}</span></div>
              ) : null}
              {roster.data?.footnote ? <p className="caption subtle">{roster.data.footnote}</p> : null}
            </div>
            {open ? <Onboarding s={open} onAddEvent={() => setAddFor(open.artistId)} /> : null}
          </div>
        </ScreenState>
      </div>
      {addFor ? <AddEventModal artistId={addFor} onClose={() => setAddFor(null)} /> : null}
    </Shell>
  );
}

function RosterRow({ r, onOpen }: { r: Row; onOpen?: () => void }) {
  const pending = !!r.onboarding;
  const sellTone = r.avgSellThrough == null ? 'accent' : r.avgSellThrough < 50 ? 'danger' : r.avgSellThrough < 70 ? 'warning' : 'accent';
  return (
    <tr className={`${pending ? 'highlight-row clickable' : ''}`} onClick={onOpen}>
      <td><div className="cell-artist"><Avatar id={r.id} name={r.name} /><div className="stack-xs"><span>{r.name}</span>{pending ? <span className="micro accent">New signing</span> : <span className="micro">{r.genre}</span>}</div></div></td>
      <td className="num">{r.monthlyListeners != null ? f.compact(r.monthlyListeners) : <span className="caption">{pending ? 'Waiting for data' : '—'}</span>}</td>
      <td className={`num ${r.growthPct == null ? '' : r.growthPct >= 0 ? 'good' : 'danger'}`}>{r.growthPct != null ? f.signedPercent(r.growthPct) : '—'}</td>
      <td className="num">{r.upcomingShows || (pending ? <span className="caption">None yet</span> : 0)}</td>
      <td style={{ minWidth: 130 }}>{r.avgSellThrough != null ? <div className="stack-xs"><span className="num">{pct(r.avgSellThrough)}</span><ProgressBar value={r.avgSellThrough} tone={sellTone} /></div> : '—'}</td>
      <td className="num">{r.ticketRevenueLei ? lei(r.ticketRevenueLei) : '—'}</td>
      <td className="num">{r.followers ? num(r.followers) : pending ? <span className="caption">Pending</span> : 0}</td>
      <td className={r.newsTonePct != null && r.newsTonePct < 60 ? 'danger' : ''}>{r.newsTonePct != null ? `${pct(r.newsTonePct)} positive` : pending ? 'New signing' : '—'}</td>
      <td>{r.lastRelease ? <div className="stack-xs"><span>{r.lastRelease.title}</span>{r.lastRelease.changePct != null ? <span className={`micro ${r.lastRelease.changePct >= 0 ? 'good' : 'danger'}`}>{f.signedPercent(r.lastRelease.changePct)} vs previous, first 28 days</span> : null}</div> : <span className="caption">{pending ? 'Pending' : '—'}</span>}</td>
    </tr>
  );
}

function Onboarding({ s, onAddEvent }: { s: Signings['items'][number]; onAddEvent: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const done = () => { void qc.invalidateQueries({ queryKey: qk.management.signings }); void qc.invalidateQueries({ queryKey: ['management', 'roster'] }); };
  const resend = useMutation({ mutationFn: () => api.m.resendInvite(s.artistId), onSuccess: () => { done(); toast('Invite sent again.'); }, onError: (e) => toast(errorText(e)) });
  const page = useMutation({ mutationFn: () => api.m.createFanPage(s.artistId), onSuccess: () => { done(); toast(`${s.name} now has a Fan app page.`); }, onError: (e) => toast(errorText(e)) });
  const scoutUrl = (u: string | null) => (u && /^https?:/.test(u) ? u : SCOUT_URL && u ? `${SCOUT_URL.replace(/\/$/, '')}${u.startsWith('/') ? u : `/${u}`}` : SCOUT_URL || null);
  return (
    <div className="card selected panel" style={{ gap: 14 }}>
      <div className="row"><span className="avatar-sm lg">{s.initials}</span><div className="grow stack-xs"><span className="h3">Onboarding · {s.name}</span><span className="caption">{[s.signedAt ? `Signed ${f.dayLong(s.signedAt)}` : null, s.deal].filter(Boolean).join(' · ')}</span></div></div>
      <div className="row"><div className="grow"><ProgressBar value={(s.done / s.total) * 100} /></div><span className="caption">{s.done} of {s.total}</span></div>
      {s.steps.map((st) => (
        <div key={st.step} className="step">
          <span className={`ic ${st.status === 'done' ? 'done' : st.status === 'waiting' ? 'waiting' : 'todo'}`}><Icon name={st.status === 'done' ? 'check' : st.status === 'waiting' ? 'clock' : 'user'} size={18} /></span>
          <div className="grow stack-xs"><span className="small-strong">{st.title}</span><span className="caption">{st.detail}</span></div>
          {st.action === 'view_scout_profile' && scoutUrl(st.actionUrl) ? <a className="link" href={scoutUrl(st.actionUrl)!} target="_blank" rel="noreferrer">View scout profile</a> : null}
          {st.action === 'resend_invite' ? <button type="button" className="link" disabled={resend.isPending} onClick={() => resend.mutate()}>{resend.isPending ? 'Sending…' : 'Resend'}</button> : null}
          {st.action === 'create_fan_page' ? <Button inline small disabled={page.isPending} onClick={() => page.mutate()}>{page.isPending ? 'Creating…' : 'Create page'}</Button> : null}
          {st.action === 'add_event' ? <Button inline small variant="secondary" onClick={onAddEvent}>Add event</Button> : null}
        </div>
      ))}
      <p className="micro">Streaming numbers appear in Overview and Roster once the artist connects Spotify for Artists. Until then, the row shows “Waiting for data”.</p>
    </div>
  );
}
