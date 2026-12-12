import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { AudienceRules, Campaign, CampaignResults, OfferSpec } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { dateTime, f, lei, num, pct, range } from '../lib/format';
import type { Nav, RootParamList } from '../nav';
import { ShowRow } from '../ui/blocks';
import { Legend, LineChart } from '../ui/charts';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { Button, Card, CheckRow, Confirm, Field, KpiGrid, KpiTile, Mascot, Overline, Pill, Row, ScreenState, ShareRow, T, Tag, Toggle } from '../ui/ui';

const TIERS = ['Gold', 'Silver', 'Fan'] as const;

/** Campaigns list (no frame), with Reset demo behind a confirmation. */
export function CampaignsScreen() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigation<Nav>();
  const q = useQuery({ queryKey: qk.management.campaigns, queryFn: () => api.m.campaigns() });
  const [reset, setReset] = useState(false);
  const doReset = useMutation({ mutationFn: () => api.platform.resetDemo(), onSuccess: () => { setReset(false); void qc.invalidateQueries(); toast('Demo data is back to the start.'); }, onError: (e) => toast(errorText(e)) });
  const drafts = q.data?.filter((c) => c.status === 'draft') ?? [];
  const sent = q.data?.filter((c) => c.status === 'sent') ?? [];
  return (
    <Screen title="Campaigns" sub="Nothing goes out without your review." onRefresh={() => void q.refetch()} refreshing={q.isRefetching}
      right={<Button small tone="secondary" icon="template" label="Templates" onPress={() => nav.navigate('Templates')} />}>
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()} empty={q.data && !q.data.length ? 'No campaigns yet. Disco suggests them on pages with an alert.' : null}>
        {drafts.length ? <Overline>Drafts</Overline> : null}
        {drafts.map((c) => (
          <Card key={c.id} onPress={() => nav.navigate('Campaign', { id: c.id })}>
            <Row><T v="smallStrong" style={{ flex: 1 }}>{c.name}</T><Tag label="Draft" tone="muted" /></Row>
            <T v="caption">{[c.draftedByAi ? 'Drafted by Disco' : null, c.artist, `${num(c.audienceCount)} fans`].filter(Boolean).join(' · ')}</T>
          </Card>
        ))}
        {sent.length ? <Overline>Sent</Overline> : null}
        {sent.map((c) => (
          <Card key={c.id} onPress={() => nav.navigate('Campaign', { id: c.id })}>
            <Row><T v="smallStrong" style={{ flex: 1 }}>{c.name}</T><Tag label={c.type === 'offer' ? 'Offer' : 'Push'} tone="accent" /></Row>
            <T v="caption">{[c.sentAt ? dateTime(c.sentAt) : null, `${num(c.delivered)} delivered`, `${num(c.opened)} opened`, c.type === 'offer' ? `${num(c.converted)} bought` : null].filter(Boolean).join(' · ')}</T>
          </Card>
        ))}
      </ScreenState>
      <Button tone="danger" small label="Reset demo" onPress={() => setReset(true)} style={{ alignSelf: 'center', marginTop: 8 }} />
      <Confirm visible={reset} title="Reset the demo?" body="Campaigns sent, offers, Fan app orders and new events from the demo are removed, and the seed data comes back. This cannot be undone."
        confirm="Reset demo" danger busy={doReset.isPending} onConfirm={() => doReset.mutate()} onClose={() => setReset(false)} />
    </Screen>
  );
}

/** Review while a draft (16:3524), results once sent (16:3739). */
export function CampaignScreen() {
  const { id } = useRoute<RouteProp<RootParamList, 'Campaign'>>().params;
  const api = useApi();
  const q = useQuery({ queryKey: qk.management.campaign(id), queryFn: () => api.m.campaign(id) });
  if (!q.data) return <Screen back title="Campaign"><ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>{null}</ScreenState></Screen>;
  return q.data.status === 'draft' ? <Review c={q.data} /> : <Results c={q.data} />;
}

const sub = (c: Campaign) => [c.artist?.name ?? c.event?.artist, c.event?.city, c.event ? f.dayLong(c.event.startsAt) : null].filter(Boolean).join(' · ');
const clamp = (v: string, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== '' ? Math.max(lo, Math.min(hi, n)) : d; };

function Review({ c }: { c: Campaign }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigation<Nav>();
  const [rules, setRules] = useState<AudienceRules>(c.audienceRules);
  const [offer, setOffer] = useState<OfferSpec | null>(c.offer);
  const [title, setTitle] = useState(c.title);
  const [body, setBody] = useState(c.body);
  const [banner, setBanner] = useState(c.channels.eventBanner);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setTitle(c.title); setBody(c.body); }, [c.title, c.body]);
  const audience = useQuery({ queryKey: ['management', 'campaign-audience', c.id, JSON.stringify(rules)], queryFn: () => api.m.campaignAudience(c.id, { audienceRules: rules }), placeholderData: (p) => p });
  const count = audience.data?.count ?? c.audienceCount;
  const patch = () => api.m.patchCampaign(c.id, { audienceRules: rules, offer, title: title.trim(), body: body.trim(), channels: { notification: true, eventBanner: banner } });
  const save = useMutation({ mutationFn: patch, onSuccess: (n) => { qc.setQueryData(qk.management.campaign(c.id), n); toast('Draft saved.'); }, onError: (e) => toast(errorText(e)) });
  const rewrite = useMutation({ mutationFn: async () => { await patch(); return api.m.rewriteCampaign(c.id); }, onSuccess: (n) => { qc.setQueryData(qk.management.campaign(c.id), n); setTitle(n.title); setBody(n.body); }, onError: (e) => toast(errorText(e)) });
  const send = useMutation({
    mutationFn: async () => { await patch(); return api.m.sendCampaign(c.id); },
    onSuccess: (n) => { setConfirm(false); qc.setQueryData(qk.management.campaign(c.id), n); void qc.invalidateQueries({ queryKey: qk.management.all }); },
    onError: (e) => { setConfirm(false); toast(errorText(e)); },
  });
  const remove = useMutation({ mutationFn: () => api.m.deleteCampaign(c.id), onSuccess: () => { void qc.invalidateQueries({ queryKey: qk.management.campaigns }); nav.goBack(); } });
  const artist = c.artist?.name ?? c.event?.artist ?? 'the artist';
  const setTier = (t: (typeof TIERS)[number]) => setRules((r) => ({ ...r, tiers: r.tiers.includes(t) ? (r.tiers.length > 1 ? r.tiers.filter((x) => x !== t) : r.tiers) : [...r.tiers, t] }));
  const filled = (s: string) => s.replace(/\{tier\}/g, 'Silver');
  return (
    <Screen back title={c.name} sub={sub(c)}>
      {c.draftedByAi ? <Row gap={6} style={{ alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}><Mascot size={12} /><T v="caption" color={colors.accent}>Drafted by Disco · review before sending</T></Row> : null}
      <Card>
        <Row><T v="h3" style={{ flex: 1 }}>Audience</T><T v="smallStrong" color={colors.accent}>{num(count)} fans</T></Row>
        <CheckRow on={rules.follows_artist} onChange={(v) => setRules((r) => ({ ...r, follows_artist: v }))} label={`Follow ${artist}`} />
        <CheckRow on={rules.bought_before} onChange={(v) => setRules((r) => ({ ...r, bought_before: v }))} label={`Bought a ${artist} ticket before`} />
        <CheckRow on locked label="Push notifications turned on" />
        {c.event ? <CheckRow on={rules.exclude_event_ticket_holders} onChange={(v) => setRules((r) => ({ ...r, exclude_event_ticket_holders: v }))} label={`Exclude fans who already hold a ${c.event.city} ticket`} /> : null}
        <Row>{TIERS.map((t) => <Pill key={t} label={t} on={rules.tiers.includes(t)} onPress={() => setTier(t)} />)}</Row>
        {audience.data ? <T v="micro">{audience.data.byTier.map((t) => `${t.tier} ${num(t.count)}`).join(' · ')}</T> : null}
      </Card>
      {offer ? (
        <Card>
          <T v="h3">Offer</T>
          <Field label="What fans get" value={offer.title} onChangeText={(v) => setOffer({ ...offer, title: v })} maxLength={160} />
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label="Open for (hours)" numeric value={String(offer.window_hours)} onChangeText={(v) => setOffer({ ...offer, window_hours: clamp(v, 1, 720, 48) })} />
            <Field label="Redemption cap" numeric value={offer.total_cap != null ? String(offer.total_cap) : ''} placeholder="No cap" onChangeText={(v) => setOffer({ ...offer, total_cap: v ? clamp(v, 1, 1e6, 1) : null })} />
          </Row>
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label="Loyalty bonus" numeric value={String(offer.loyalty_bonus)} onChangeText={(v) => setOffer({ ...offer, loyalty_bonus: clamp(v, 0, 500, 0) })} />
            <Field label="Tickets per fan" numeric value={String(offer.per_fan_limit)} onChangeText={(v) => setOffer({ ...offer, per_fan_limit: clamp(v, 1, 8, 2) })} />
          </Row>
        </Card>
      ) : null}
      <Card>
        <Row><T v="h3" style={{ flex: 1 }}>Message</T><Button small tone="ghost" icon="refresh" label={rewrite.isPending ? 'Rewriting…' : 'Rewrite with Disco'} disabled={rewrite.isPending} onPress={() => rewrite.mutate()} /></Row>
        <Field label="Title" value={title} onChangeText={setTitle} maxLength={160} />
        <Field label="Text" value={body} onChangeText={setBody} multiline maxLength={600} />
        <CheckRow on locked label="Fan app notification" />
        {c.event ? <Row><Toggle on={banner} onChange={setBanner} label="Event page banner" /><T v="body">Event page banner</T></Row> : null}
      </Card>
      <Card>
        <T v="overline">How fans see it</T>
        <Row gap={10} style={{ backgroundColor: colors.surface2, borderRadius: 12, padding: 12, alignItems: 'flex-start' }}><Icon name="bell" size={18} color={colors.purpleText} /><View style={{ flex: 1 }}><T v="smallStrong">{filled(title)}</T><T v="caption">{filled(body)}</T></View></Row>
        {banner && c.event ? <View style={{ borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12 }}><T v="smallStrong" color={colors.accent}>{offer?.title ?? title}</T><T v="micro">Shown on the {c.event.city} event page in the Fan app</T></View> : null}
      </Card>
      {c.forecast ? <Card><T v="overline">Disco forecast</T><T v="big">{range(c.forecast.low, c.forecast.high, c.forecast.unit)}</T><T v="caption">{c.forecast.basis}</T></Card> : null}
      <Card><Row><T v="small" style={{ flex: 1 }}>Send</T><T v="smallStrong" color={colors.accent}>Now · to the Fan app inbox</T></Row></Card>
      <Row><Button label="Save draft" tone="secondary" loading={save.isPending} onPress={() => save.mutate()} style={{ flex: 1 }} /><Button label="Send campaign" icon="send" disabled={!count || !title.trim() || !body.trim()} onPress={() => setConfirm(true)} style={{ flex: 1 }} /></Row>
      <Button small tone="ghost" label="Delete draft" onPress={() => remove.mutate()} />
      <Confirm visible={confirm} title={`Send to ${num(count)} fans now?`} body={`They get a Fan app notification${banner && c.event ? ' and see the banner on the event page' : ''}${offer ? `. The offer is open for ${offer.window_hours} hours` : ''}. A sent campaign cannot be recalled.`}
        confirm="Send now" busy={send.isPending} onConfirm={() => send.mutate()} onClose={() => setConfirm(false)} />
    </Screen>
  );
}

function Results({ c }: { c: Campaign }) {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const toast = useToast();
  const q = useQuery({ queryKey: qk.management.campaignResults(c.id), queryFn: () => api.m.campaignResults(c.id), refetchInterval: (s) => (s.state.data && !(s.state.data as CampaignResults).complete ? 2000 : false) });
  const follow = useMutation({ mutationFn: () => api.m.followUpCampaign(c.id), onSuccess: (n) => nav.push('Campaign', { id: n.id }), onError: (e) => toast(errorText(e)) });
  const r = q.data;
  const max = (xs: number[]) => Math.max(1, ...xs);
  return (
    <Screen back title={c.name} sub={c.sentAt ? `Sent ${dateTime(c.sentAt)}${r ? ` · ${r.complete ? 'first 72 hours' : `${Math.round(r.hoursElapsed)} h so far`}` : ''}` : sub(c)} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <Card tone="good"><Row gap={10} style={{ alignItems: 'flex-start' }}><Icon name="check" size={18} color={colors.good} /><View style={{ flex: 1 }}><T v="smallStrong">Campaign sent to {num(c.audienceCount)} fans</T><T v="caption" color={colors.text}>Delivered through the Fan app.{r?.simulated ? ' Demo: results play out over a few minutes.' : ''}</T></View></Row></Card>
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {r ? (
          <>
            <KpiGrid>
              <KpiTile label="Delivered" value={f.number(r.kpis.delivered)} sub={`${pct(r.kpis.deliveredPct)} of audience`} />
              <KpiTile label="Opened" value={f.number(r.kpis.opened)} sub={`${pct(r.kpis.openRatePct)} open rate`} tone="good" />
              {c.type === 'offer' ? <KpiTile label="Tickets bought" value={f.number(r.kpis.tickets)} sub={r.kpis.forecastLabel} tone="good" /> : null}
              {c.type === 'offer' ? <KpiTile label="Ticket revenue" value={lei(r.kpis.revenue)} sub="from this campaign" tone="good" /> : null}
            </KpiGrid>
            <Card>
              <T v="h3">{c.type === 'offer' ? 'Tickets' : 'Opens'} · first 72 hours</T>
              <Legend items={[{ label: 'This campaign' }, { label: 'Typical', compare: true }]} />
              <LineChart series={[{ points: r.chart.series.map((p) => p.typical), compare: true, dashed: true, name: 'Typical campaign' }, { points: r.chart.series.map((p) => p.campaign), name: 'This campaign' }]} ticks={['Sent', '24 h', '48 h', '72 h']}
                labels={r.chart.series.map((p) => (p.hour === 0 ? 'Sent' : `${p.hour} h after sending`))} format={(v) => `${num(Math.round(v))} ${c.type === 'offer' ? 'tickets' : 'opens'}`} note={r.chart.note} />
            </Card>
            {r.event ? <><Overline>Event now</Overline><ShowRow e={r.event} was={r.wasPct} /></> : null}
            {c.type === 'offer' ? (
              <>
                <Card><T v="overline">Who bought</T>{r.whoBought.map((t) => <ShareRow key={t.tier} label={`${t.tier === 'Fan' ? 'Fan / new' : t.tier} · ${pct(t.ratePct, 1)}`} pct={(t.tickets / max(r.whoBought.map((x) => x.tickets))) * 100} value={`${num(t.tickets)} tickets`} />)}</Card>
                <Card><T v="overline">Bought through this campaign</T>{r.byTicketType.map((t) => <ShareRow key={t.key} label={t.label} pct={(t.tickets / max(r.byTicketType.map((x) => x.tickets))) * 100} value={num(t.tickets)} />)}{r.addonIncluded ? <T v="micro">{r.addonIncluded}</T> : null}</Card>
              </>
            ) : null}
            {r.followUp ? (
              <Card selected>
                <Row gap={10} style={{ alignItems: 'flex-start' }}><Mascot size={22} /><T v="small" style={{ flex: 1 }}>{r.followUp.text}</T></Row>
                <Button icon="spark" label={follow.isPending ? 'Preparing…' : 'Prepare follow-up'} loading={follow.isPending} onPress={() => follow.mutate()} />
              </Card>
            ) : null}
          </>
        ) : null}
      </ScreenState>
    </Screen>
  );
}
