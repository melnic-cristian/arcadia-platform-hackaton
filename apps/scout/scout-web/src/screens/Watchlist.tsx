import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { ScoutDisco, Spike, WatchlistQuery } from '@contracts/scout';
import { confidenceText, contactIcon, DISCO_FOOTER, errorText, PERIODS } from '@shared/copy';
import { useApi, useToast } from '../lib/api';
import { useScoutAction, useWatchToggle } from '../lib/actions';
import { compareStore } from '../lib/compare';
import { DiscoMascot, Icon } from '../ui/icons';
import { ProspectRow } from '../ui/ProspectRow';
import { Shell } from '../ui/Shell';
import { AiTag, Button, Chip, CloseButton, copyText, Drawer, EmptyCard, PageHead, ScreenState, useIsPhone } from '../ui/ui';

export function WatchlistPage() {
  const api = useApi();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const watch = useWatchToggle();
  const [period, setPeriod] = useState<WatchlistQuery['period']>('7d');
  const [discoFor, setDiscoFor] = useState<Spike | null>(null);
  const list = useQuery({ queryKey: qk.scout.watchlist(period), queryFn: () => api.scout.watchlist(period), placeholderData: keepPreviousData });
  const items = list.data?.items ?? [];
  const open = list.data?.spikes.filter((s) => !s.loggedAt) ?? [];

  return (
    <Shell>
      <div className="page">
        <PageHead title="Watchlist" sub={list.data ? `${items.length} ${items.length === 1 ? 'artist' : 'artists'} you follow · Disco flags sudden jumps` : 'Artists you follow'} demo={items.some((i) => i.demo)} />
        <div className="chips">
          {PERIODS.map((p) => <Chip key={p.key} label={p.label} on={period === p.key} onClick={() => setPeriod(p.key)} />)}
        </div>
        <ScreenState loading={list.isPending} error={list.isError ? errorText(list.error) : null} onRetry={() => { void list.refetch(); }}>
          {open.map((s) => (
            <div key={s.id} className="spike-banner" role="button" tabIndex={0} onClick={() => setDiscoFor(s)}>
              <Icon name="trend" size={18} />
              <div className="grow stack-xs">
                <span className="small-strong">{s.title}</span>
                <span className="caption">About {formatMultiple(s.multiple)}× the usual daily gain. Disco has suggestions.</span>
              </div>
              <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setDiscoFor(s); }}>
                <DiscoMascot size={16} />Ask Disco
              </Button>
            </div>
          ))}
          {items.length ? (
            <div className="stack-sm">
              {items.map((row, i) => (
                <ProspectRow
                  key={row.id}
                  row={row}
                  rank={i + 1}
                  selected={!!row.spike && !row.spike.loggedAt}
                  line={row.note}
                  onOpen={() => navigate(`/artists/${row.id}`)}
                  onStar={phone ? undefined : () => watch.mutate(row)}
                />
              ))}
            </div>
          ) : (
            <EmptyCard title="Nobody on your watchlist yet" body="Star an artist on Discover to follow their numbers here. Disco flags sudden jumps." action={<Button className="inline" size="sm" onClick={() => navigate('/')}>Go to Discover</Button>} />
          )}
        </ScreenState>
      </div>
      {discoFor ? <DiscoPanel spike={discoFor} onClose={() => setDiscoFor(null)} /> : null}
    </Shell>
  );
}

function formatMultiple(n: number): string {
  return n.toFixed(1).replace(/\.0$/, '');
}

const ACTION_SUB: Record<ScoutDisco['actions'][number]['kind'], string> = {
  log_spike: 'Adds the jump to the card log, marked as from Disco',
  add_to_pipeline: 'Starts a card in Discovered with the jump logged',
  compare: 'Same signals, side by side',
  open_contacts: 'From public profiles; reaching out stays with you',
};

/** Figma 35:409 / 38:1477. Disco appears only for a spike and only offers actions this app can run. */
function DiscoPanel({ spike, onClose }: { spike: Spike; onClose: () => void }) {
  const api = useApi();
  const navigate = useNavigate();
  const toast = useToast();
  const [showContacts, setShowContacts] = useState(false);
  const disco = useQuery({ queryKey: qk.scout.disco(spike.id), queryFn: () => api.scout.disco(spike.id) });
  const card = useQuery({ queryKey: qk.scout.card(spike.prospectId), queryFn: () => api.scout.card(spike.prospectId), enabled: showContacts });
  const log = useScoutAction((a, _: void) => a.scout.logSpike(spike.id), () => {
    toast(`Spike logged on ${spike.pseudonym}'s pipeline card.`);
    onClose();
    navigate(`/pipeline?card=${spike.prospectId}`);
  });

  const run = (a: ScoutDisco['actions'][number]) => {
    if (a.kind === 'log_spike' || a.kind === 'add_to_pipeline') log.mutate();
    if (a.kind === 'compare') {
      const ids = [spike.prospectId, ...(a.withIds ?? [])];
      compareStore.set(ids);
      navigate(`/compare?ids=${ids.join(',')}`);
    }
    if (a.kind === 'open_contacts') setShowContacts(true);
  };

  return (
    <Drawer onClose={onClose}>
      <div className="row">
        <DiscoMascot size={26} />
        <div className="grow stack-xs">
          <span className="h3">Disco</span>
          <span className="micro">AI assistant · reading this page</span>
        </div>
        <CloseButton onClick={onClose} />
      </div>
      <ScreenState loading={disco.isPending} error={disco.isError ? errorText(disco.error) : null} onRetry={() => { void disco.refetch(); }}>
        {disco.data ? (
          <div className="disco-card">
            <div className="head">{disco.data.heading}</div>
            <div className="section">
              <div className="row"><span className="overline">What I see</span>{disco.data.whatISee.ai ? <AiTag /> : <span className="micro subtle">{disco.data.whatISee.label}</span>}</div>
              <ul className="bullets">{disco.data.whatISee.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
            <div className="section">
              <span className="overline">What you can do</span>
              {disco.data.actions.map((a, i) => (
                <div key={a.kind} className="disco-action">
                  <div className="grow stack-xs">
                    <span className="small-strong">{a.label}</span>
                    <span className="micro">{ACTION_SUB[a.kind]}</span>
                  </div>
                  <Button size="sm" variant={i === 0 ? 'primary' : 'secondary'} disabled={log.isPending && (a.kind === 'log_spike' || a.kind === 'add_to_pipeline')} onClick={() => run(a)}>
                    {a.kind === 'log_spike' ? 'Log' : a.kind === 'add_to_pipeline' ? 'Add' : a.kind === 'compare' ? 'Open' : 'Show'}
                  </Button>
                </div>
              ))}
              {showContacts ? (
                <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                  {card.isPending ? <div className="skeleton" style={{ height: 48 }} /> : null}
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
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </ScreenState>
      <div className="disco-foot">
        <Icon name="info" size={14} color="var(--subtle)" />
        <span className="micro subtle">{DISCO_FOOTER}</span>
      </div>
    </Drawer>
  );
}
