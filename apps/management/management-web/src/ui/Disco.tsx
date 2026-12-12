import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { DiscoQuery } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { range } from '../lib/format';
import { Button, Mascot, ScreenState } from './ui';
import { Icon } from './icons';

type Scope = Partial<{ eventId: string; artistId: string; releaseId: string; newsId: string }>;
type AlertRef = { key: string; eventId: string | null; artistId: string | null; releaseId: string | null; newsId: string | null };
const Ctx = createContext<{ open: (alert?: AlertRef) => void; count: number }>({ open: () => {}, count: 0 });
/** "Ask Disco" on an alert opens the panel of the page. */
export const useDisco = () => useContext(Ctx);

/**
 * Disco (AI assistant), Figma 12:1082 / 15:3703. Shown only when the page has an alert with a template
 * (CLAUDE.md: Management pages with an alert). Facts are computed by the API; the model only words them.
 */
export function DiscoHost({ scope, alerts, children }: { scope: Scope; alerts?: AlertRef[]; children: ReactNode }) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<string | undefined>();
  // Pages without an entity of their own (Overview) open Disco on the alert it was asked about.
  const [picked, setPicked] = useState<Scope | null>(null);
  const scoped = Boolean(scope.eventId || scope.artistId || scope.releaseId || scope.newsId);
  const active: Partial<DiscoQuery> = picked ?? scope;
  const disco = useQuery({ queryKey: qk.management.disco(active), queryFn: () => api.m.disco(active), enabled: scoped || picked != null });
  const openPanel = useCallback((a?: AlertRef) => {
    const target = a ?? (scoped ? undefined : alerts?.[0]);
    if (target && !scoped) setPicked(refScope(target));
    setFocus(target?.key);
    setOpen(true);
  }, [alerts, scoped]);
  const count = scoped ? disco.data?.suggestionCount ?? 0 : alerts?.length ?? 0;
  const show = count > 0;
  return (
    <Ctx.Provider value={{ open: openPanel, count }}>
      {children}
      {show && !open ? (
        <button type="button" className="disco-fab" aria-label={`Ask Disco, ${count} ${count === 1 ? 'suggestion' : 'suggestions'}`} onClick={() => openPanel()}>
          <Mascot size={38} /><span className="n">{count}</span>
        </button>
      ) : null}
      {open ? <DiscoPanel data={disco.data} loading={disco.isPending} error={disco.isError ? errorText(disco.error) : null} focus={focus} onClose={() => setOpen(false)} /> : null}
    </Ctx.Provider>
  );
}

function DiscoPanel({ data, loading, error, focus, onClose }: {
  data: Awaited<ReturnType<ReturnType<typeof useApi>['m']['disco']>> | undefined; loading: boolean; error: string | null; focus?: string; onClose: () => void;
}) {
  const api = useApi();
  const navigate = useNavigate();
  const toast = useToast();
  const prepare = useMutation({
    mutationFn: (v: { templateId: string; alertKey: string; eventId: string | null; artistId: string | null }) =>
      api.m.draftCampaign({ templateId: v.templateId, alertKey: v.alertKey, eventId: v.eventId ?? undefined, artistId: v.artistId ?? undefined }),
    onSuccess: (c) => { onClose(); navigate(`/campaigns/${c.id}`); },
    onError: (e) => toast(errorText(e)),
  });
  const items = (data?.items ?? []).slice().sort((a, b) => Number(b.alert.key === focus) - Number(a.alert.key === focus));
  return (
    <aside className="disco-panel" role="dialog" aria-label="Disco">
      <div className="disco-head">
        <Mascot size={30} />
        <div className="grow stack-xs"><span className="h3">Disco</span><span className="caption">AI assistant · reading this page</span></div>
        <button type="button" aria-label="Close Disco" className="subtle" onClick={onClose}><Icon name="close" size={18} /></button>
      </div>
      <ScreenState loading={loading} error={error} empty={!loading && !items.length ? 'Nothing needs action on this page.' : null}>
        {items.map((it) => (
          <div key={it.alert.key} className="stack">
            {items.length > 1 ? <p className="small-strong">{it.alert.title}</p> : null}
            <div className="disco-see">
              <div className="row"><span className="overline grow">What I see</span><span className="micro">{it.whatISee.label}</span></div>
              <ul>{it.whatISee.bullets.map((b) => <li key={b}><Icon name="spark" size={12} /><span>{b}</span></li>)}</ul>
            </div>
            {it.suggestions.length ? <p className="overline">Suggested actions</p> : null}
            {it.suggestions.map((s) => (
              <div key={s.templateId} className={`suggestion ${s.templateId === bestOf(it.suggestions) ? 'best' : ''}`}>
                <p className="small-strong" style={{ fontSize: 14 }}>{s.title}</p>
                <p className="caption">{s.subtitle}</p>
                {s.benchmark ? <p className="micro">{s.benchmark}</p> : null}
                {s.impact ? <p className="micro">{s.impact}</p> : null}
                <div className="foot">
                  <span className="range">{range(s.forecast.low, s.forecast.high, s.forecast.unit)}</span>
                  <span className="caption grow">{cap(s.confidence)} confidence</span>
                  <Button inline small variant={s.templateId === bestOf(it.suggestions) ? 'primary' : 'secondary'} disabled={prepare.isPending}
                    onClick={() => prepare.mutate({ templateId: s.templateId, alertKey: it.alert.key, eventId: s.eventId ?? it.alert.eventId, artistId: it.alert.artistId })}>
                    <Icon name="spark" size={13} />{prepare.isPending && prepare.variables?.templateId === s.templateId ? 'Preparing…' : 'Prepare'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ))}
        <Link to="/campaigns/templates" className="small accent" onClick={onClose}>Disco builds actions from your templates. Edit action templates →</Link>
        <p className="caption" style={{ display: 'flex', gap: 8 }}>
          <Icon name="clock" size={14} />
          <span>Disco only suggests actions this app can run, and nothing goes out without your review.{data ? ` History: ${data.actionsThisMonth} ${data.actionsThisMonth === 1 ? 'action' : 'actions'} this month.` : ''}</span>
        </p>
      </ScreenState>
    </aside>
  );
}

const RANK = { high: 3, medium: 2, low: 1 } as const;
/** The suggestion to lead with: highest confidence, then the biggest expected effect. */
function bestOf(list: { templateId: string; confidence: keyof typeof RANK; forecast: { high: number } }[]): string | undefined {
  return [...list].sort((a, b) => RANK[b.confidence] - RANK[a.confidence] || b.forecast.high - a.forecast.high)[0]?.templateId;
}

function refScope(a: AlertRef): Scope {
  if (a.eventId) return { eventId: a.eventId };
  if (a.releaseId) return { releaseId: a.releaseId };
  if (a.newsId) return { newsId: a.newsId };
  return a.artistId ? { artistId: a.artistId } : {};
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
