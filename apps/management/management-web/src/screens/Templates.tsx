import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { AudienceRules, OfferSpec, Template, TemplateBody, TemplatesList } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { num } from '../lib/format';
import { Shell } from '../ui/Shell';
import { Button, Card, CheckRow, Field, Modal, PageHead, ScreenState, TextField, Toggle } from '../ui/ui';
import { Icon } from '../ui/icons';

type Draft = TemplateBody & { guardrails: { max_one_offer_per_days: number; no_offers_last_days: number } };
const TIERS = ['Gold', 'Silver', 'Fan'] as const;
const KINDS: { value: OfferSpec['kind']; label: string }[] = [
  { value: 'early_access', label: 'Early access' }, { value: 'perk', label: 'Perk' }, { value: 'discount', label: 'Discount' }, { value: 'bundle', label: 'Bundle (add-on included)' },
];
const NEWS_CATS = ['risk', 'promo', 'positive', 'negative'] as const;

const blank = (): Draft => ({
  name: '', type: 'push', enabled: true, triggers: [{ rule: 'pace_below', params: { threshold_pct: 70 } }],
  audience: { follows_artist: true, bought_before: false, tiers: ['Gold', 'Silver', 'Fan'], exclude_event_ticket_holders: false, push_opt_in: true },
  offer: null, message: { title: '{artist} in {city}', body: '' }, guardrails: { max_one_offer_per_days: 14, no_offers_last_days: 3 },
});
const toDraft = (t: Template): Draft => ({
  name: t.name, type: t.type, enabled: t.enabled, triggers: t.triggers, audience: t.audience, offer: t.offer, message: t.message,
  guardrails: { max_one_offer_per_days: t.guardrails.max_one_offer_per_days, no_offers_last_days: t.guardrails.no_offers_last_days },
});
const defaultOffer = (): OfferSpec => ({ kind: 'early_access', title: 'Early access', detail: '', window_hours: 48, discount_pct: null, per_fan_limit: 2, total_cap: 200, ticket_type: null, loyalty_bonus: 0 });

/** Action templates (Figma 26:5733, phone 28:6021 / 28:6093): what Disco is allowed to suggest. */
export function TemplatesPage() {
  const { id } = useParams();
  const api = useApi();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: qk.management.templates, queryFn: () => api.m.templates() });
  const list = q.data?.templates ?? [];
  const isNew = id === 'new';
  const current = isNew ? null : list.find((t) => t.id === id) ?? (id ? null : list[0] ?? null);
  const enable = useMutation({
    mutationFn: (v: { id: string; enabled: boolean }) => api.m.patchTemplate(v.id, { enabled: v.enabled }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.management.templates }),
    onError: (e) => toast(errorText(e)),
  });
  return (
    <Shell>
      <div className="page">
        <PageHead title="Campaigns" sub="Action templates decide what Disco is allowed to suggest" />
        <div className="tabs">
          <Link to="/campaigns" className="tab">Campaigns</Link>
          <span className="tab on">Action templates</span>
        </div>
        <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
          {q.data ? (
            <div className="tpl-layout">
              <div className="stack">
                {list.map((t) => (
                  <Card key={t.id} selected={current?.id === t.id} onClick={() => navigate(`/campaigns/templates/${t.id}`)}>
                    <div className="row">
                      <span className="small-strong grow">{t.name}</span>
                      <span onClick={(e) => e.stopPropagation()}><Toggle on={t.enabled} onChange={(v) => enable.mutate({ id: t.id, enabled: v })} label={`${t.name} ${t.enabled ? 'on' : 'off'}`} /></span>
                    </div>
                    <span className="caption">{t.type === 'offer' ? 'In-app offer' : 'Push'} · {t.audience.tiers.length === 3 ? 'all tiers' : t.audience.tiers.join(', ')}{t.sent ? ` · sent ${t.sent}×` : ''}{current?.id === t.id ? ' · editing' : ''}</span>
                  </Card>
                ))}
                <Button variant="secondary" onClick={() => navigate('/campaigns/templates/new')}><Icon name="plus" size={16} />New template</Button>
              </div>
              {isNew || current ? <Editor key={current?.id ?? 'new'} t={current} data={q.data} /> : <div className="card empty"><p className="small">This template was deleted.</p></div>}
            </div>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}

function audienceLine(e: { total: number; tiers: { tier: string; count: number }[]; perArtist: { count: number }[] }): string {
  const base = `About ${num(e.total)} fans in total (${e.tiers.filter((x) => x.count).map((x) => `${x.tier} ${num(x.count)}`).join(', ') || 'none yet'}).`;
  const per = e.perArtist.map((a) => a.count).filter((n) => n > 0);
  if (per.length < 2 || Math.min(...per) === Math.max(...per)) return base;
  return `${base} For one artist it is usually ${num(Math.min(...per))} to ${num(Math.max(...per))}.`;
}

function Editor({ t, data }: { t: Template | null; data: TemplatesList }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [d, setD] = useState<Draft>(() => (t ? toDraft(t) : blank()));
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { if (t) setD(toDraft(t)); }, [t]);
  const audienceKey = JSON.stringify(d.audience);
  const est = useQuery({ queryKey: ['management', 'template-audience', audienceKey], queryFn: () => api.m.templateAudience({ audience: d.audience }), placeholderData: (p) => p });

  const save = useMutation({
    mutationFn: () => (t ? api.m.patchTemplate(t.id, d) : api.m.createTemplate(d)),
    onSuccess: (n) => { void qc.invalidateQueries({ queryKey: qk.management.templates }); toast('Template saved.'); if (!t) navigate(`/campaigns/templates/${n.id}`, { replace: true }); },
    onError: (e) => toast(errorText(e)),
  });
  const test = useMutation({ mutationFn: () => api.m.testTemplate(t!.id), onSuccess: () => toast('Test sent to your Fan app inbox (no offer attached).'), onError: (e) => toast(errorText(e)) });
  const remove = useMutation({ mutationFn: () => api.m.deleteTemplate(t!.id), onSuccess: () => { void qc.invalidateQueries({ queryKey: qk.management.templates }); navigate('/campaigns/templates'); } });

  const trig = (rule: string) => d.triggers.find((x) => x.rule === rule);
  const setTrig = (rule: 'pace_below' | 'release_no_push' | 'news_flag', on: boolean, params: Record<string, unknown>) =>
    setD((x) => ({ ...x, triggers: on ? [...x.triggers.filter((y) => y.rule !== rule), { rule, params }] : x.triggers.filter((y) => y.rule !== rule) }));
  const setAud = (patch: Partial<AudienceRules>) => setD((x) => ({ ...x, audience: { ...x.audience, ...patch } }));
  const setOffer = (patch: Partial<OfferSpec>) => setD((x) => ({ ...x, offer: { ...(x.offer ?? defaultOffer()), ...patch } }));
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (data.sample as Record<string, string>)[k] ?? m);
  const newsCats = ((trig('news_flag')?.params.categories as string[] | undefined) ?? []);
  const pace = Number(trig('pace_below')?.params.threshold_pct ?? 70);
  const problem = !d.name.trim() ? 'Name the template.' : !d.message.title.trim() || !d.message.body.trim() ? 'Write the title and text.' : !d.triggers.length ? 'Pick at least one alert it can answer.' : null;
  const used = useMemo(() => data.variables.filter((v) => `${d.message.title} ${d.message.body}`.includes(`{${v}}`)), [d.message, data.variables]);

  return (
    <>
      <div className="stack">
        <div className="card">
          <h3 className="h3">Template</h3>
          <div className="grid2">
            <TextField label="Name" value={d.name} onChange={(v) => setD({ ...d, name: v })} maxLength={120} />
            <Field label="Action type">
              <select value={d.type} onChange={(e) => setD({ ...d, type: e.target.value as 'push' | 'offer', offer: e.target.value === 'offer' ? d.offer ?? defaultOffer() : null })}>
                <option value="push">Fan app notification</option><option value="offer">In-app offer</option>
              </select>
            </Field>
          </div>
        </div>
        <div className="card">
          <h3 className="h3">When Disco may suggest it</h3>
          <p className="caption">Disco only suggests this on pages with a matching alert.</p>
          <div className="row">
            <div className="grow"><CheckRow on={!!trig('pace_below')} onChange={(v) => setTrig('pace_below', v, { threshold_pct: pace })} label="Show sales below this share of usual pace" /></div>
            <input className="mini" type="number" min={10} max={100} value={pace} aria-label="Pace threshold %" onChange={(e) => setTrig('pace_below', true, { threshold_pct: Math.max(10, Math.min(100, e.target.valueAsNumber || 70)) })} /><span className="caption">%</span>
          </div>
          <CheckRow on={!!trig('release_no_push')} onChange={(v) => setTrig('release_no_push', v, { window_days: 42 })} label="New release from the artist, not announced in the Fan app (42 days)" />
          <CheckRow on={!!trig('news_flag')} onChange={(v) => setTrig('news_flag', v, { categories: newsCats.length ? newsCats : ['promo'] })} label="News about the artist" />
          {trig('news_flag') ? (
            <div className="tabs" style={{ paddingLeft: 28 }}>
              {NEWS_CATS.map((c) => <button key={c} type="button" className={`tab ${newsCats.includes(c) ? 'on' : ''}`} onClick={() => {
                const next = newsCats.includes(c) ? newsCats.filter((x) => x !== c) : [...newsCats, c];
                setTrig('news_flag', true, { categories: next.length ? next : [c] });
              }}>{c[0]!.toUpperCase() + c.slice(1)}</button>)}
            </div>
          ) : null}
        </div>
        <div className="card">
          <h3 className="h3">Who gets it</h3>
          <div className="row"><span className="caption">Loyalty tier</span><div className="tabs">{TIERS.map((x) => (
            <button key={x} type="button" className={`tab ${d.audience.tiers.includes(x) ? 'on' : ''}`} onClick={() => setAud({ tiers: d.audience.tiers.includes(x) ? (d.audience.tiers.length > 1 ? d.audience.tiers.filter((y) => y !== x) : d.audience.tiers) : [...d.audience.tiers, x] })}>{x}</button>
          ))}</div></div>
          <CheckRow on={d.audience.follows_artist} onChange={(v) => setAud({ follows_artist: v })} label="Follows the event's artist in the Fan app" />
          <CheckRow on={d.audience.bought_before} onChange={(v) => setAud({ bought_before: v })} label="Bought a ticket for the artist before" />
          <CheckRow on={d.audience.exclude_event_ticket_holders} onChange={(v) => setAud({ exclude_event_ticket_holders: v })} label="Has not bought a ticket for this event" />
          <CheckRow on disabled label="Push notifications on (always)" />
          {est.data ? <p className="small accent">{audienceLine(est.data)}</p> : null}
        </div>
      </div>
      <div className="stack">
        {d.type === 'offer' && d.offer ? (
          <div className="card">
            <h3 className="h3">Offer</h3>
            <div className="grid2">
              <Field label="Offer"><select value={d.offer.kind} onChange={(e) => setOffer({ kind: e.target.value as OfferSpec['kind'], discount_pct: e.target.value === 'discount' ? d.offer!.discount_pct ?? 10 : null })}>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></Field>
              <Field label="Open for (hours)"><input type="number" min={1} max={720} value={d.offer.window_hours} onChange={(e) => setOffer({ window_hours: Math.max(1, Math.min(720, e.target.valueAsNumber || 48)) })} /></Field>
            </div>
            <TextField label="What fans get" value={d.offer.title} onChange={(v) => setOffer({ title: v })} maxLength={160} />
            <div className="grid3">
              <Field label="Discount %"><input type="number" min={1} max={90} disabled={d.offer.kind !== 'discount'} value={d.offer.discount_pct ?? ''} placeholder="None" onChange={(e) => setOffer({ discount_pct: e.target.value ? Math.max(1, Math.min(90, e.target.valueAsNumber)) : null })} /></Field>
              <Field label="Per fan (max tickets)"><input type="number" min={1} max={8} value={d.offer.per_fan_limit} onChange={(e) => setOffer({ per_fan_limit: Math.max(1, Math.min(8, e.target.valueAsNumber || 2)) })} /></Field>
              <Field label="Total cap"><input type="number" min={1} value={d.offer.total_cap ?? ''} placeholder="No cap" onChange={(e) => setOffer({ total_cap: e.target.value ? Math.max(1, Math.round(e.target.valueAsNumber)) : null })} /></Field>
            </div>
            <Field label="Loyalty bonus (points)"><input type="number" min={0} max={500} value={d.offer.loyalty_bonus} onChange={(e) => setOffer({ loyalty_bonus: Math.max(0, Math.min(500, e.target.valueAsNumber || 0)) })} /></Field>
          </div>
        ) : null}
        <div className="card">
          <h3 className="h3">Message</h3>
          <p className="caption">Disco fills the variables and drafts the copy. You review before anything is sent.</p>
          <TextField label="Title" value={d.message.title} onChange={(v) => setD({ ...d, message: { ...d.message, title: v } })} maxLength={160} />
          <TextField label="Text" value={d.message.body} onChange={(v) => setD({ ...d, message: { ...d.message, body: v } })} maxLength={600} multiline />
          <div className="row" style={{ flexWrap: 'wrap' }}><span className="caption">Variables</span>{data.variables.map((v) => (
            <button key={v} type="button" className={`chip ${used.includes(v) ? 'on' : ''}`} onClick={() => setD({ ...d, message: { ...d.message, body: `${d.message.body}${d.message.body.endsWith(' ') || !d.message.body ? '' : ' '}{${v}}` } })}>{`{${v}}`}</button>
          ))}</div>
        </div>
        <div className="card">
          <h3 className="h3">Guardrails</h3>
          <div className="row"><span className="small grow">Max 1 offer per fan every</span><input className="mini" type="number" min={0} max={90} value={d.guardrails.max_one_offer_per_days} onChange={(e) => setD({ ...d, guardrails: { ...d.guardrails, max_one_offer_per_days: Math.max(0, Math.min(90, e.target.valueAsNumber || 0)) } })} /><span className="caption">days</span></div>
          <div className="row"><span className="small grow">Not in the last</span><input className="mini" type="number" min={0} max={30} value={d.guardrails.no_offers_last_days} onChange={(e) => setD({ ...d, guardrails: { ...d.guardrails, no_offers_last_days: Math.max(0, Math.min(30, e.target.valueAsNumber || 0)) } })} /><span className="caption">days before the show</span></div>
          <CheckRow on disabled label="Manager review before sending (always on)" />
        </div>
        <div className="card">
          <span className="overline">Fan app preview</span>
          <div className="preview-banner">
            <span className="micro accent">{d.type === 'offer' && d.offer ? `${KINDS.find((k) => k.value === d.offer!.kind)?.label.toUpperCase()} · ${d.offer.window_hours}h` : 'NOTIFICATION'}</span>
            <span className="small-strong">{fill(d.message.title) || 'Title'}</span>
            <span className="caption">{fill(d.message.body) || 'Text'}</span>
          </div>
          <p className="micro">Filled with the sample show: {data.sample.artist} · {data.sample.city}, {data.sample.date}.</p>
        </div>
        <div className="row">
          {t ? <Button variant="secondary" disabled={test.isPending} onClick={() => test.mutate()}><Icon name="bell" size={16} />{test.isPending ? 'Sending…' : 'Send test to my Fan app'}</Button> : null}
          <Button disabled={!!problem || save.isPending} title={problem ?? undefined} onClick={() => save.mutate()}><Icon name="check" size={16} />{save.isPending ? 'Saving…' : 'Save template'}</Button>
        </div>
        {problem ? <p className="micro">{problem}</p> : null}
        {t ? <button type="button" className="caption subtle" style={{ alignSelf: 'center' }} onClick={() => setConfirmDelete(true)}>Delete template</button> : null}
      </div>
      {confirmDelete && t ? (
        <Modal small title={`Delete “${t.name}”?`} onClose={() => setConfirmDelete(false)}>
          <p className="small">Disco stops suggesting it. Campaigns already sent keep their results. Reset demo brings seeded templates back.</p>
          <div className="row"><Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>Delete</Button></div>
        </Modal>
      ) : null}
    </>
  );
}
