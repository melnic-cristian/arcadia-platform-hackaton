import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { AudienceRules, Campaign, CampaignResults, OfferSpec } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { dateTime, f, lei, num, pct, range } from '../lib/format';
import { ShowRow } from '../ui/blocks';
import { LineChart } from '../ui/charts';
import { BackButton, Shell } from '../ui/Shell';
import { TopActions } from '../ui/TopBar';
import { Button, Card, CheckRow, Field, KpiTile, Legend, Mascot, Modal, Overline, PageHead, ScreenState, ShareRow, Tag, TextField, Toggle } from '../ui/ui';
import { Icon } from '../ui/icons';

const TIERS = ['Gold', 'Silver', 'Fan'] as const;

/** Campaigns list (no frame): drafts first, then sent, with Reset demo (confirm dialog). */
export function CampaignsPage() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: qk.management.campaigns, queryFn: () => api.m.campaigns() });
  const [confirmReset, setConfirmReset] = useState(false);
  const reset = useMutation({
    mutationFn: () => api.platform.resetDemo(),
    onSuccess: () => { setConfirmReset(false); void qc.invalidateQueries(); toast('Demo data is back to the start.'); },
    onError: (e) => toast(errorText(e)),
  });
  const drafts = q.data?.filter((c) => c.status === 'draft') ?? [];
  const sent = q.data?.filter((c) => c.status === 'sent') ?? [];
  return (
    <Shell>
      <div className="page">
        <PageHead title="Campaigns" sub="Fan app notifications and in-app offers. Nothing goes out without your review."
          right={<TopActions><Link to="/campaigns/templates" className="btn secondary inline"><Icon name="template" size={16} />Action templates</Link></TopActions>} />
        <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()} empty={q.data && !q.data.length ? 'No campaigns yet. Disco suggests them on pages with an alert.' : null}>
          {drafts.length ? <Overline>Drafts</Overline> : null}
          {drafts.map((c) => (
            <Card key={c.id} onClick={() => navigate(`/campaigns/${c.id}`)}>
              <div className="row"><span className="small-strong grow">{c.name}</span>{c.draftedByAi ? <span className="drafted"><Mascot size={12} />Drafted by Disco</span> : null}<Tag label="Draft" tone="muted" /></div>
              <span className="caption">{[c.artist, c.template, `${num(c.audienceCount)} fans`, `created ${dateTime(c.createdAt)}`].filter(Boolean).join(' · ')}</span>
            </Card>
          ))}
          {sent.length ? <Overline>Sent</Overline> : null}
          {sent.map((c) => (
            <Card key={c.id} onClick={() => navigate(`/campaigns/${c.id}`)}>
              <div className="row"><span className="small-strong grow">{c.name}</span><Tag label={c.type === 'offer' ? 'In-app offer' : 'Notification'} tone="accent" /></div>
              <span className="caption">{[c.artist, c.sentAt ? `sent ${dateTime(c.sentAt)}` : null, `${num(c.delivered)} delivered`, `${num(c.opened)} opened`, c.type === 'offer' ? `${num(c.converted)} bought` : null].filter(Boolean).join(' · ')}</span>
            </Card>
          ))}
        </ScreenState>
        <div className="row" style={{ marginTop: 12 }}>
          <span className="caption grow">Demo: Reset demo puts every campaign, offer and order made during the demo back to the starting data.</span>
          <Button inline small variant="danger" onClick={() => setConfirmReset(true)}>Reset demo</Button>
        </div>
      </div>
      {confirmReset ? (
        <Modal small title="Reset the demo?" onClose={() => setConfirmReset(false)}>
          <p className="small">Campaigns sent, offers, Fan app orders and new events from the demo are removed, and the seed data comes back. This cannot be undone.</p>
          <div className="row"><Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancel</Button><Button variant="danger" disabled={reset.isPending} onClick={() => reset.mutate()}>{reset.isPending ? 'Resetting…' : 'Reset demo'}</Button></div>
        </Modal>
      ) : null}
    </Shell>
  );
}

/** /campaigns/:id: the review (13:1829) while a draft, the results (13:2391) once sent. */
export function CampaignPage() {
  const { id = '' } = useParams();
  const api = useApi();
  const q = useQuery({ queryKey: qk.management.campaign(id), queryFn: () => api.m.campaign(id) });
  return (
    <Shell>
      <div className="page">
        <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
          {q.data ? (q.data.status === 'draft' ? <Review c={q.data} /> : <Results c={q.data} />) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}

function subtitle(c: Campaign) {
  const e = c.event;
  return [c.artist?.name ?? e?.artist, e?.city, e ? f.dayLong(e.startsAt) : null].filter(Boolean).join(' · ');
}

function Review({ c }: { c: Campaign }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [rules, setRules] = useState<AudienceRules>(c.audienceRules);
  const [offer, setOffer] = useState<OfferSpec | null>(c.offer);
  const [title, setTitle] = useState(c.title);
  const [body, setBody] = useState(c.body);
  const [banner, setBanner] = useState(c.channels.eventBanner);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setTitle(c.title); setBody(c.body); }, [c.title, c.body]);

  const rulesKey = JSON.stringify(rules);
  const audience = useQuery({
    queryKey: ['management', 'campaign-audience', c.id, rulesKey],
    queryFn: () => api.m.campaignAudience(c.id, { audienceRules: rules }),
    placeholderData: (p) => p,
  });
  const count = audience.data?.count ?? c.audienceCount;
  const patch = () => api.m.patchCampaign(c.id, { audienceRules: rules, offer, title: title.trim(), body: body.trim(), channels: { notification: true, eventBanner: banner } });
  const save = useMutation({ mutationFn: patch, onSuccess: (n) => { qc.setQueryData(qk.management.campaign(c.id), n); toast('Draft saved.'); }, onError: (e) => toast(errorText(e)) });
  const rewrite = useMutation({
    mutationFn: async () => { await patch(); return api.m.rewriteCampaign(c.id); },
    onSuccess: (n) => { qc.setQueryData(qk.management.campaign(c.id), n); setTitle(n.title); setBody(n.body); },
    onError: (e) => toast(errorText(e)),
  });
  const send = useMutation({
    mutationFn: async () => { await patch(); return api.m.sendCampaign(c.id); },
    onSuccess: (n) => { setConfirm(false); qc.setQueryData(qk.management.campaign(c.id), n); void qc.invalidateQueries({ queryKey: qk.management.all }); },
    onError: (e) => { setConfirm(false); toast(errorText(e)); },
  });
  const remove = useMutation({ mutationFn: () => api.m.deleteCampaign(c.id), onSuccess: () => { void qc.invalidateQueries({ queryKey: qk.management.campaigns }); navigate('/campaigns'); } });

  const artist = c.artist?.name ?? c.event?.artist ?? 'the artist';
  const tierLabel = rules.tiers.length === 3 ? 'All loyalty tiers (Fan, Silver, Gold)' : `Only ${rules.tiers.join(' and ')} ${rules.tiers.length === 1 ? 'tier' : 'tiers'}`;
  const setTiers = (t: (typeof TIERS)[number]) => setRules((r) => ({ ...r, tiers: r.tiers.includes(t) ? (r.tiers.length > 1 ? r.tiers.filter((x) => x !== t) : r.tiers) : [...r.tiers, t] }));
  const filled = (s: string) => s.replace(/\{tier\}/g, 'Silver');
  const canSend = count > 0 && title.trim() && body.trim();

  return (
    <>
      <PageHead left={<BackButton fallback="/campaigns" />} title={c.name} sub={subtitle(c)}
        right={c.draftedByAi ? <span className="drafted"><Mascot size={13} />Drafted by Disco · review before sending</span> : null} />
      <div className="cols">
        <div className="col">
          <div className="card">
            <div className="card-head"><h3 className="h3">Audience</h3><span className="small-strong accent">{audience.isFetching && !audience.data ? '…' : `${num(count)} fans`}</span></div>
            <CheckRow on={rules.follows_artist} onChange={(v) => setRules((r) => ({ ...r, follows_artist: v }))} label={`Follow ${artist}`} />
            <CheckRow on={rules.bought_before} onChange={(v) => setRules((r) => ({ ...r, bought_before: v }))} label={`Bought a ${artist} ticket before`} />
            <CheckRow on disabled label="Push notifications turned on (always)" />
            {c.event ? <CheckRow on={rules.exclude_event_ticket_holders} onChange={(v) => setRules((r) => ({ ...r, exclude_event_ticket_holders: v }))} label={`Exclude fans who already hold a ${c.event.city} ticket`} /> : null}
            <div className="stack-sm">
              <span className="small">{tierLabel}</span>
              <div className="tabs">{TIERS.map((t) => <button key={t} type="button" className={`tab ${rules.tiers.includes(t) ? 'on' : ''}`} onClick={() => setTiers(t)}>{t}</button>)}</div>
            </div>
            {audience.data ? <p className="micro">{audience.data.byTier.map((t) => `${t.tier} ${num(t.count)}`).join(' · ')}{!rules.follows_artist && !rules.bought_before ? ' · fans not linked to the artist convert at half the rate' : ''}</p> : null}
            {c.template ? <p className="micro">Guardrails from “{c.template.name}”: max 1 offer per fan every {c.template.guardrails.max_one_offer_per_days} days, none in the last {c.template.guardrails.no_offers_last_days} days before the show.</p> : null}
          </div>
          {offer ? (
            <div className="card">
              <h3 className="h3">Offer</h3>
              <div className="grid2">
                <TextField label="What fans get" value={offer.title} onChange={(v) => setOffer({ ...offer, title: v })} maxLength={160} />
                <Field label="Open for (hours after sending)"><input type="number" min={1} max={720} value={offer.window_hours} onChange={(e) => setOffer({ ...offer, window_hours: clamp(e.target.valueAsNumber, 1, 720) })} /></Field>
                <Field label="Redemption cap (blank = no cap)"><input type="number" min={1} value={offer.total_cap ?? ''} onChange={(e) => setOffer({ ...offer, total_cap: e.target.value ? Math.max(1, Math.round(e.target.valueAsNumber)) : null })} /></Field>
                <Field label="Loyalty bonus (points on redemption)"><input type="number" min={0} max={500} value={offer.loyalty_bonus} onChange={(e) => setOffer({ ...offer, loyalty_bonus: clamp(e.target.valueAsNumber, 0, 500) })} /></Field>
                <Field label="Tickets per fan"><input type="number" min={1} max={8} value={offer.per_fan_limit} onChange={(e) => setOffer({ ...offer, per_fan_limit: clamp(e.target.valueAsNumber, 1, 8) })} /></Field>
                {offer.kind === 'discount' ? <Field label="Discount %"><input type="number" min={1} max={90} value={offer.discount_pct ?? 10} onChange={(e) => setOffer({ ...offer, discount_pct: clamp(e.target.valueAsNumber, 1, 90) })} /></Field> : null}
              </div>
              <TextField label="Details" value={offer.detail} onChange={(v) => setOffer({ ...offer, detail: v })} maxLength={400} multiline />
            </div>
          ) : null}
          <div className="card">
            <div className="card-head"><h3 className="h3">Message</h3><button type="button" className="link" disabled={rewrite.isPending} onClick={() => rewrite.mutate()}><Icon name="refresh" size={13} />{rewrite.isPending ? 'Rewriting…' : 'Rewrite with Disco'}</button></div>
            <TextField label="Title" value={title} onChange={setTitle} maxLength={160} />
            <TextField label="Text" value={body} onChange={setBody} maxLength={600} multiline />
            <p className="micro">{'{tier}'} is filled in for each fan. Available: {'{artist} {city} {date} {price} {tier} {venue}'}.</p>
            <div className="row" style={{ gap: 20, flexWrap: 'wrap' }}>
              <CheckRow on disabled label="Fan app notification" />
              {c.event ? <span className="row"><Toggle on={banner} onChange={setBanner} label="Event page banner" /><span className="small">Event page banner</span></span> : null}
            </div>
          </div>
        </div>
        <div className="col panel">
          <div className="card">
            <span className="overline">How fans see it</span>
            <div className="preview-push"><Icon name="bell" size={18} color="var(--purple-text)" /><div className="stack-xs"><span className="small-strong">{filled(title)}</span><span className="caption">{filled(body)}</span></div></div>
            {banner && c.event ? <div className="preview-banner"><span className="small-strong accent">{offer?.title ?? title}</span><span className="micro">Shown on the {c.event.city} event page in the Fan app</span></div> : null}
          </div>
          {c.forecast ? (
            <div className="card">
              <span className="overline">Disco forecast</span>
              <span className="big-number good">{range(c.forecast.low, c.forecast.high, c.forecast.unit)}</span>
              <span className="caption">{c.forecast.basis}</span>
              {c.forecast.ceiling ? <span className="micro">{c.forecast.ceiling}</span> : null}
            </div>
          ) : null}
          <div className="card"><div className="row"><span className="small grow">Send</span><span className="small-strong accent">Now · to the Fan app inbox</span></div>{c.deliveryNote && !c.deliveryNote.startsWith('Now') ? <span className="micro">{c.deliveryNote}</span> : null}</div>
          <div className="row">
            <Button variant="secondary" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save draft'}</Button>
            <Button disabled={!canSend || send.isPending} onClick={() => setConfirm(true)}><Icon name="send" size={16} />Send campaign</Button>
          </div>
          <button type="button" className="caption subtle" onClick={() => remove.mutate()} style={{ alignSelf: 'center' }}>Delete draft</button>
        </div>
      </div>
      {confirm ? (
        <Modal small title={`Send to ${num(count)} fans now?`} onClose={() => setConfirm(false)}>
          <p className="small">They get a Fan app notification{banner && c.event ? ' and see the banner on the event page' : ''}{offer ? `. The offer is open for ${offer.window_hours} hours` : ''}. A sent campaign cannot be recalled.</p>
          <div className="row"><Button variant="secondary" onClick={() => setConfirm(false)}>Cancel</Button><Button disabled={send.isPending} onClick={() => send.mutate()}>{send.isPending ? 'Sending…' : 'Send now'}</Button></div>
        </Modal>
      ) : null}
    </>
  );
}

const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : lo);

function Results({ c }: { c: Campaign }) {
  const api = useApi();
  const navigate = useNavigate();
  const toast = useToast();
  const q = useQuery({
    queryKey: qk.management.campaignResults(c.id),
    queryFn: () => api.m.campaignResults(c.id),
    refetchInterval: (query) => (query.state.data && !(query.state.data as CampaignResults).complete ? 2000 : false),
  });
  const follow = useMutation({ mutationFn: () => api.m.followUpCampaign(c.id), onSuccess: (n) => navigate(`/campaigns/${n.id}`), onError: (e) => toast(errorText(e)) });
  const r = q.data;
  const ticks = useMemo(() => ['Sent', '24 h', '48 h', '72 h'], []);
  return (
    <>
      <PageHead left={<BackButton fallback="/campaigns" />} title={c.name} sub={c.sentAt ? `Sent ${dateTime(c.sentAt)}${r ? ` · ${r.complete ? 'first 72 hours' : `${Math.round(r.hoursElapsed)} hours so far`}` : ''}` : subtitle(c)} />
      <div className="banner good">
        <Icon name="check" size={18} />
        <div className="grow stack-xs">
          <span className="small-strong">Campaign sent to {num(c.audienceCount)} fans</span>
          <span className="caption" style={{ color: 'var(--text)', opacity: 0.85 }}>Delivered through the Fan app.{r?.simulated ? ` Demo: results play out ${r.speed > 1 ? `72 hours in about ${Math.round(72 * 3600 / r.speed)} seconds` : 'in real time'}; real Fan app purchases count at once.` : ''}</span>
        </div>
      </div>
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {r ? (
          <>
            <div className="kpis">
              <KpiTile label="Delivered" value={f.number(r.kpis.delivered)} sub={`${pct(r.kpis.deliveredPct)} of audience`} />
              <KpiTile label="Opened" value={f.number(r.kpis.opened)} sub={`${pct(r.kpis.openRatePct)} open rate`} tone="good" />
              {c.type === 'offer' ? <KpiTile label="Tickets bought" value={f.number(r.kpis.tickets)} sub={r.kpis.forecastLabel} tone="good" /> : null}
              {c.type === 'offer' ? <KpiTile label="Ticket revenue" value={lei(r.kpis.revenue)} sub="from this campaign" tone="good" /> : null}
            </div>
            <div className="cols">
              <div className="col">
                <div className="card">
                  <div className="card-head"><h3 className="h3">{c.type === 'offer' ? 'Tickets' : 'Opens'} from this campaign · first 72 hours</h3><Legend items={[{ label: 'This campaign' }, { label: 'Typical campaign', compare: true }]} /></div>
                  <LineChart height={150} series={[{ points: r.chart.series.map((p) => p.typical), compare: true, dashed: true, name: 'Typical campaign' }, { points: r.chart.series.map((p) => p.campaign), name: 'This campaign' }]} ticks={ticks}
                    labels={r.chart.series.map((p) => (p.hour === 0 ? 'Sent' : `${p.hour} h after sending`))} format={(v) => `${num(Math.round(v))} ${c.type === 'offer' ? 'tickets' : 'opens'}`} note={r.chart.note} />
                </div>
                {r.event ? <><Overline>Event now</Overline><ShowRow e={r.event} was={r.wasPct} /></> : null}
              </div>
              <div className="col">
                {c.type === 'offer' ? (
                  <>
                    <div className="card">
                      <span className="overline">Who bought</span>
                      {r.whoBought.map((t) => <ShareRow key={t.tier} label={`${t.tier === 'Fan' ? 'Fan / new' : t.tier} · ${pct(t.ratePct, 1)} converted`} pct={maxPct(r.whoBought.map((x) => x.tickets), t.tickets)} value={`${num(t.tickets)} tickets`} />)}
                    </div>
                    <div className="card">
                      <span className="overline">Bought through this campaign</span>
                      {r.byTicketType.map((t) => <ShareRow key={t.key} label={t.label} pct={maxPct(r.byTicketType.map((x) => x.tickets), t.tickets)} value={num(t.tickets)} />)}
                      {r.addonIncluded ? <p className="micro">{r.addonIncluded}</p> : null}
                    </div>
                  </>
                ) : null}
                {r.followUp ? (
                  <div className="card selected">
                    <div className="row top"><Mascot size={22} /><p className="small grow">{r.followUp.text}</p></div>
                    <Button inline disabled={follow.isPending} onClick={() => follow.mutate()}><Icon name="spark" size={14} />{follow.isPending ? 'Preparing…' : 'Prepare follow-up'}</Button>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

const maxPct = (all: number[], v: number) => (Math.max(1, ...all) ? (v / Math.max(1, ...all)) * 100 : 0);
