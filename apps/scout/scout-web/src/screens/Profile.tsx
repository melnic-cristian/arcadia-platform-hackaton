import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { ProspectProfile } from '@contracts/scout';
import {
  CONTACTS_NOTE, compactValue, confidenceText, contactIcon, dayMonth, errorText, metricChange, MOVABLE_STAGES, orderedMetrics,
  profileSub, releaseMeta, scoreText, STAGE_LABEL, verdictTone,
} from '@shared/copy';
import { useApi } from '../lib/api';
import { useScoutAction, useWatchToggle } from '../lib/actions';
import { compareStore } from '../lib/compare';
import { Icon } from '../ui/icons';
import { BackButton, Shell } from '../ui/Shell';
import { AiTag, Avatar, Button, Card, copyText, KpiTile, Legend, LineChart, Overline, PageHead, ScoreBox, ScreenState, useIsPhone } from '../ui/ui';
import { OutreachDialog, SignDialog } from './dialogs';

export function ProfilePage() {
  const { id = '' } = useParams();
  const api = useApi();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const profile = useQuery({ queryKey: qk.scout.prospect(id), queryFn: () => api.scout.prospect(id) });
  const card = useQuery({ queryKey: qk.scout.card(id), queryFn: () => api.scout.card(id) });
  const watch = useWatchToggle();
  const [dialog, setDialog] = useState<'sign' | 'outreach' | null>(null);
  const p = profile.data;

  return (
    <Shell>
      <div className="page">
        <ScreenState loading={profile.isPending} error={profile.isError ? errorText(profile.error) : null} onRetry={() => { void profile.refetch(); }}>
          {p ? (
            <>
              <PageHead
                title={p.pseudonym}
                sub={profileSub(p)}
                demo={p.demo}
                left={<div className="row"><BackButton fallback="/" /><Avatar initials={p.initials} size={44} /></div>}
                right={(
                  <div className="head-actions">
                    <ScoreBox score={scoreText(p.score)} big />
                    <Button variant="secondary" icon={p.watching ? 'star-on' : 'star'} onClick={() => watch.mutate(p)}>{p.watching ? 'Watching' : 'Watch'}</Button>
                    <Button variant="secondary" icon="plus" onClick={() => navigate(`/compare?ids=${compareStore.add(p.id).join(',')}`)}>Add to compare</Button>
                    <StageMenu p={p} onSign={() => setDialog('sign')} onOutreach={() => setDialog('outreach')} />
                  </div>
                )}
              />

              <div className="kpis five">
                {orderedMetrics(p.metrics).slice(0, phone ? 4 : 5).map(({ key, metric }) => (
                  <KpiTile
                    key={key}
                    label={metric.label}
                    value={compactValue(metric, key)}
                    sub={metricChange(metric)}
                    tone={metric.change != null && metric.change < 0 ? 'danger' : 'good'}
                    foot={metric.source}
                  />
                ))}
              </div>

              <div className="cols profile">
                <div className="col">
                  <Series p={p} />
                  <div className="halves">
                    <Releases p={p} />
                    <LabelCheck p={p} />
                  </div>
                </div>
                <div className="col">
                  <Card>
                    <div className="row between">
                      <span className="small-strong">Why this one, why now</span>
                      {p.why.ai ? <AiTag /> : <span className="micro subtle">{p.why.label}</span>}
                    </div>
                    <ul className="bullets">{p.why.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
                  </Card>
                  <Card>
                    <span className="small-strong">Likely contact methods</span>
                    {card.isPending ? <div className="skeleton" style={{ height: 64 }} /> : null}
                    {card.data?.contacts.length === 0 ? <p className="caption">No public contact found yet.</p> : null}
                    {card.data?.contacts.map((c) => (
                      <div key={`${c.kind}-${c.display}`} className="contact">
                        <Icon name={contactIcon(c.kind)} size={16} />
                        <div className="grow stack-xs">
                          <span className="small-strong">{c.display}</span>
                          <span className="micro">{c.label} · {c.source} · {confidenceText(c.confidence)}</span>
                        </div>
                        <button type="button" className="icon-btn ghost" aria-label={`Copy ${c.label}`} onClick={() => copyText(c.display)}><Icon name="copy" size={14} /></button>
                      </div>
                    ))}
                    <p className="micro subtle">{CONTACTS_NOTE}</p>
                  </Card>
                </div>
              </div>
            </>
          ) : null}
        </ScreenState>
      </div>
      {p && dialog === 'sign' ? <SignDialog who={p} onClose={() => setDialog(null)} /> : null}
      {p && dialog === 'outreach' ? <OutreachDialog who={p} stage={p.stage} onClose={() => setDialog(null)} /> : null}
    </Shell>
  );
}

/** Figma 41:1714: pipeline stage picker plus sign, log outreach and remove. */
function StageMenu({ p, onSign, onOutreach }: { p: ProspectProfile; onSign: () => void; onOutreach: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const setStage = useScoutAction((api, stage: (typeof MOVABLE_STAGES)[number] | null) => api.scout.setStage(p.id, { stage }), () => setOpen(false));

  useEffect(() => {
    if (!open) return undefined;
    const on = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', on);
    return () => document.removeEventListener('mousedown', on);
  }, [open]);

  if (p.stage === 'signed') return <Button disabled icon="check">Signed</Button>;
  if (!p.stage || p.stage === 'passed') {
    return <Button icon="plus" disabled={setStage.isPending} onClick={() => setStage.mutate('discovered')}>Add to pipeline</Button>;
  }
  return (
    <div className="filter-wrap" ref={ref}>
      <Button icon="chev-down" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{STAGE_LABEL[p.stage]}</Button>
      {open ? (
        <div className="menu" style={{ position: 'absolute', right: 0, top: 46, zIndex: 15, width: 220 }}>
          <Overline className="subtle">Pipeline stage</Overline>
          {MOVABLE_STAGES.map((s) => (
            <button key={s} type="button" className={`menu-item ${p.stage === s ? 'on' : ''}`} onClick={() => (p.stage === s ? setOpen(false) : setStage.mutate(s))}>
              {STAGE_LABEL[s]}
              {p.stage === s ? <><span className="val">{p.stageSince ? `since ${dayMonth(p.stageSince)}` : ''}</span><Icon name="check" size={14} color="var(--accent)" /></> : null}
            </button>
          ))}
          <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0' }} />
          <button type="button" className="menu-item good" onClick={() => { setOpen(false); onSign(); }}><Icon name="check" size={14} />Mark as signed…</button>
          <button type="button" className="menu-item" onClick={() => { setOpen(false); onOutreach(); }}><Icon name="pencil" size={14} />Log outreach…</button>
          <button type="button" className="menu-item danger" onClick={() => setStage.mutate(null)}><Icon name="trash" size={14} />Remove from pipeline</button>
        </div>
      ) : null}
    </div>
  );
}

function Series({ p }: { p: ProspectProfile }) {
  const s = p.series;
  if (!s || s.points.length < 2) {
    return <Card><span className="small-strong">Growth over 90 days</span><p className="caption">Not enough daily data yet. The chart fills in after the next daily runs.</p></Card>;
  }
  const n = s.points.length;
  const ticks = [`${n} days ago`, `${Math.round((n * 2) / 3)} days`, `${Math.round(n / 3)} days`, 'Today'];
  return (
    <Card>
      <div className="row between wrap">
        <span className="small-strong">{s.label}, last {n} days</span>
        <Legend items={[{ label: p.pseudonym }, ...(s.median.length ? [{ label: 'Median tracked artist', compare: true }] : [])]} />
      </div>
      <LineChart you={s.points.map((x) => x.value)} compare={s.median.map((x) => x.value)} ticks={ticks}
        labels={s.points.map((x) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(x.date)))} names={[p.pseudonym, 'Median tracked artist']} />
      {s.annotation ? (
        <div className="row top">
          {s.annotation.ai ? <AiTag /> : null}
          <span className="caption warning">{s.annotation.text}</span>
        </div>
      ) : null}
    </Card>
  );
}

function Releases({ p }: { p: ProspectProfile }) {
  return (
    <Card>
      <Overline>Releases · last 6 months</Overline>
      {p.releases.length ? p.releases.slice(0, 6).map((r) => (
        <div key={r.id} className="media-row">
          <span className="art"><Icon name="music" size={16} /></span>
          <div className="grow stack-xs">
            <span className="small-strong">{r.title}</span>
            <span className="micro">{releaseMeta(r)}{r.demo ? ' · demo' : ''}</span>
          </div>
          <div className="value">
            <span className="small-strong">{r.plays != null ? format.compact(r.plays) : '—'}</span>
            {r.playsGrowthPct != null ? <span className={`micro ${r.playsGrowthPct >= 0 ? 'good' : 'danger'}`}>{format.signedPercent(r.playsGrowthPct)}</span> : null}
          </div>
        </div>
      )) : <p className="caption">No releases found.</p>}
    </Card>
  );
}

function LabelCheck({ p }: { p: ProspectProfile }) {
  const tone = verdictTone(p.labelVerdict);
  return (
    <Card>
      <Overline>Why we think they're unsigned</Overline>
      <div className="evidence">
        {p.labelEvidence.map((e) => (
          <div key={e.source} style={{ display: 'contents' }}>
            <span className="caption">{e.source}</span>
            <span className="v">{e.finding}</span>
          </div>
        ))}
      </div>
      <div className={`row ${tone}`}>
        <Icon name={tone === 'good' ? 'check' : 'info'} size={14} />
        <span className="small-strong">{p.labelVerdict}</span>
      </div>
    </Card>
  );
}
