import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { AudienceRules, OfferSpec, Template, TemplateBody, TemplatesList } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { num } from '../lib/format';
import type { Nav, RootParamList } from '../nav';
import { Screen } from '../ui/Shell';
import { colors, fonts } from '../ui/tokens';
import { Button, Card, CheckRow, Confirm, Field, Pill, Row, ScreenState, T, Toggle } from '../ui/ui';

type Draft = TemplateBody & { guardrails: { max_one_offer_per_days: number; no_offers_last_days: number } };
const TIERS = ['Gold', 'Silver', 'Fan'] as const;
const KINDS: { value: OfferSpec['kind']; label: string }[] = [{ value: 'early_access', label: 'Early access' }, { value: 'perk', label: 'Perk' }, { value: 'discount', label: 'Discount' }, { value: 'bundle', label: 'Bundle' }];
const NEWS = ['risk', 'promo', 'positive', 'negative'] as const;
const blank = (): Draft => ({
  name: '', type: 'push', enabled: true, triggers: [{ rule: 'pace_below', params: { threshold_pct: 70 } }],
  audience: { follows_artist: true, bought_before: false, tiers: ['Gold', 'Silver', 'Fan'], exclude_event_ticket_holders: false, push_opt_in: true },
  offer: null, message: { title: '{artist} in {city}', body: '' }, guardrails: { max_one_offer_per_days: 14, no_offers_last_days: 3 },
});
const toDraft = (t: Template): Draft => ({ name: t.name, type: t.type, enabled: t.enabled, triggers: t.triggers, audience: t.audience, offer: t.offer, message: t.message, guardrails: { max_one_offer_per_days: t.guardrails.max_one_offer_per_days, no_offers_last_days: t.guardrails.no_offers_last_days } });
const defaultOffer = (): OfferSpec => ({ kind: 'early_access', title: 'Early access', detail: '', window_hours: 48, discount_pct: null, per_fan_limit: 2, total_cap: 200, ticket_type: null, loyalty_bonus: 0 });

/** Action templates (phone 28:6021). */
export function TemplatesScreen() {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: qk.management.templates, queryFn: () => api.m.templates() });
  const enable = useMutation({ mutationFn: (v: { id: string; enabled: boolean }) => api.m.patchTemplate(v.id, { enabled: v.enabled }), onSuccess: () => void qc.invalidateQueries({ queryKey: qk.management.templates }), onError: (e) => toast(errorText(e)) });
  return (
    <Screen back title="Action templates" sub="What Disco is allowed to suggest" onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {q.data?.templates.map((t) => (
          <Card key={t.id} onPress={() => nav.navigate('Template', { id: t.id })}>
            <Row><T v="smallStrong" style={{ flex: 1 }}>{t.name}</T><Toggle on={t.enabled} onChange={(v) => enable.mutate({ id: t.id, enabled: v })} label={`${t.name} ${t.enabled ? 'on' : 'off'}`} /></Row>
            <T v="caption">{t.type === 'offer' ? 'In-app offer' : 'Push'} · {t.audience.tiers.length === 3 ? 'all tiers' : t.audience.tiers.join(', ')}{t.sent ? ` · sent ${t.sent}×` : ''}</T>
          </Card>
        ))}
        <Button tone="secondary" icon="plus" label="New template" onPress={() => nav.navigate('Template', { id: 'new' })} />
      </ScreenState>
    </Screen>
  );
}

/** Template editor (phone 28:6093). */
export function TemplateScreen() {
  const { id } = useRoute<RouteProp<RootParamList, 'Template'>>().params;
  const api = useApi();
  const q = useQuery({ queryKey: qk.management.templates, queryFn: () => api.m.templates() });
  const t = id === 'new' ? null : q.data?.templates.find((x) => x.id === id) ?? null;
  if (!q.data || (id !== 'new' && !t)) return <Screen back title="Template"><ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : !q.isPending ? 'This template was deleted.' : null}>{null}</ScreenState></Screen>;
  return <Editor key={id} t={t} data={q.data} />;
}

const num0 = (v: string, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return v !== '' && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

function Editor({ t, data }: { t: Template | null; data: TemplatesList }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigation<Nav>();
  const [d, setD] = useState<Draft>(() => (t ? toDraft(t) : blank()));
  const [del, setDel] = useState(false);
  useEffect(() => { if (t) setD(toDraft(t)); }, [t]);
  const est = useQuery({ queryKey: ['management', 'template-audience', JSON.stringify(d.audience)], queryFn: () => api.m.templateAudience({ audience: d.audience }), placeholderData: (p) => p });
  const save = useMutation({ mutationFn: () => (t ? api.m.patchTemplate(t.id, d) : api.m.createTemplate(d)), onSuccess: () => { void qc.invalidateQueries({ queryKey: qk.management.templates }); toast('Template saved.'); nav.goBack(); }, onError: (e) => toast(errorText(e)) });
  const test = useMutation({ mutationFn: () => api.m.testTemplate(t!.id), onSuccess: () => toast('Test sent to your Fan app inbox (no offer attached).'), onError: (e) => toast(errorText(e)) });
  const remove = useMutation({ mutationFn: () => api.m.deleteTemplate(t!.id), onSuccess: () => { void qc.invalidateQueries({ queryKey: qk.management.templates }); nav.goBack(); } });
  const trig = (rule: string) => d.triggers.find((x) => x.rule === rule);
  const setTrig = (rule: 'pace_below' | 'release_no_push' | 'news_flag', on: boolean, params: Record<string, unknown>) => setD((x) => ({ ...x, triggers: on ? [...x.triggers.filter((y) => y.rule !== rule), { rule, params }] : x.triggers.filter((y) => y.rule !== rule) }));
  const setAud = (p: Partial<AudienceRules>) => setD((x) => ({ ...x, audience: { ...x.audience, ...p } }));
  const setOffer = (p: Partial<OfferSpec>) => setD((x) => ({ ...x, offer: { ...(x.offer ?? defaultOffer()), ...p } }));
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (data.sample as Record<string, string>)[k] ?? m);
  const cats = (trig('news_flag')?.params.categories as string[] | undefined) ?? [];
  const pace = Number(trig('pace_below')?.params.threshold_pct ?? 70);
  const problem = !d.name.trim() ? 'Name the template.' : !d.message.title.trim() || !d.message.body.trim() ? 'Write the title and text.' : !d.triggers.length ? 'Pick at least one alert it can answer.' : null;
  return (
    <Screen back title={t ? t.name : 'New template'} sub="Action template">
      <Card>
        <Field label="Name" value={d.name} onChangeText={(v) => setD({ ...d, name: v })} maxLength={120} />
        <Row><Pill label="Fan app notification" on={d.type === 'push'} onPress={() => setD({ ...d, type: 'push', offer: null })} /><Pill label="In-app offer" on={d.type === 'offer'} onPress={() => setD({ ...d, type: 'offer', offer: d.offer ?? defaultOffer() })} /></Row>
      </Card>
      <Card>
        <T v="h3">When Disco may suggest it</T>
        <Row>
          <View style={{ flex: 1 }}><CheckRow on={!!trig('pace_below')} onChange={(v) => setTrig('pace_below', v, { threshold_pct: pace })} label="Sales below this share of usual pace" /></View>
          <TextInput value={String(pace)} keyboardType="number-pad" onChangeText={(v) => setTrig('pace_below', true, { threshold_pct: num0(v, 10, 100, 70) })} style={{ width: 52, height: 36, borderRadius: 8, borderWidth: 1, borderColor: colors.borderStrong, color: colors.text, textAlign: 'center', fontFamily: fonts.medium }} /><T v="caption">%</T>
        </Row>
        <CheckRow on={!!trig('release_no_push')} onChange={(v) => setTrig('release_no_push', v, { window_days: 42 })} label="New release not announced in the Fan app" />
        <CheckRow on={!!trig('news_flag')} onChange={(v) => setTrig('news_flag', v, { categories: cats.length ? cats : ['promo'] })} label="News about the artist" />
        {trig('news_flag') ? <Row style={{ flexWrap: 'wrap' }}>{NEWS.map((c) => <Pill key={c} label={c[0]!.toUpperCase() + c.slice(1)} on={cats.includes(c)} onPress={() => { const n = cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c]; setTrig('news_flag', true, { categories: n.length ? n : [c] }); }} />)}</Row> : null}
      </Card>
      <Card>
        <T v="h3">Who gets it</T>
        <Row>{TIERS.map((x) => <Pill key={x} label={x} on={d.audience.tiers.includes(x)} onPress={() => setAud({ tiers: d.audience.tiers.includes(x) ? (d.audience.tiers.length > 1 ? d.audience.tiers.filter((y) => y !== x) : d.audience.tiers) : [...d.audience.tiers, x] })} />)}</Row>
        <CheckRow on={d.audience.follows_artist} onChange={(v) => setAud({ follows_artist: v })} label="Follows the artist in the Fan app" />
        <CheckRow on={d.audience.bought_before} onChange={(v) => setAud({ bought_before: v })} label="Bought a ticket for the artist before" />
        <CheckRow on={d.audience.exclude_event_ticket_holders} onChange={(v) => setAud({ exclude_event_ticket_holders: v })} label="Has not bought a ticket for this event" />
        <CheckRow on locked label="Push notifications on" />
        {est.data ? <T v="small" color={colors.accent}>About {num(est.data.total)} fans in total.</T> : null}
      </Card>
      {d.type === 'offer' && d.offer ? (
        <Card>
          <T v="h3">Offer</T>
          <Row style={{ flexWrap: 'wrap' }}>{KINDS.map((k) => <Pill key={k.value} label={k.label} on={d.offer!.kind === k.value} onPress={() => setOffer({ kind: k.value, discount_pct: k.value === 'discount' ? d.offer!.discount_pct ?? 10 : null })} />)}</Row>
          <Field label="What fans get" value={d.offer.title} onChangeText={(v) => setOffer({ title: v })} maxLength={160} />
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label="Open for (hours)" numeric value={String(d.offer.window_hours)} onChangeText={(v) => setOffer({ window_hours: num0(v, 1, 720, 48) })} />
            <Field label="Per fan" numeric value={String(d.offer.per_fan_limit)} onChangeText={(v) => setOffer({ per_fan_limit: num0(v, 1, 8, 2) })} />
          </Row>
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label="Total cap" numeric value={d.offer.total_cap != null ? String(d.offer.total_cap) : ''} placeholder="No cap" onChangeText={(v) => setOffer({ total_cap: v ? num0(v, 1, 1e6, 1) : null })} />
            {d.offer.kind === 'discount' ? <Field label="Discount %" numeric value={String(d.offer.discount_pct ?? 10)} onChangeText={(v) => setOffer({ discount_pct: num0(v, 1, 90, 10) })} /> : <Field label="Loyalty bonus" numeric value={String(d.offer.loyalty_bonus)} onChangeText={(v) => setOffer({ loyalty_bonus: num0(v, 0, 500, 0) })} />}
          </Row>
        </Card>
      ) : null}
      <Card>
        <T v="h3">Message</T>
        <Field label="Title" value={d.message.title} onChangeText={(v) => setD({ ...d, message: { ...d.message, title: v } })} maxLength={160} />
        <Field label="Text" value={d.message.body} onChangeText={(v) => setD({ ...d, message: { ...d.message, body: v } })} multiline maxLength={600} />
        <T v="micro">Variables: {data.variables.map((v) => `{${v}}`).join(' ')}</T>
      </Card>
      <Card>
        <T v="h3">Guardrails</T>
        <Row><T v="small" style={{ flex: 1 }}>Max 1 offer per fan every (days)</T><TextInput value={String(d.guardrails.max_one_offer_per_days)} keyboardType="number-pad" onChangeText={(v) => setD({ ...d, guardrails: { ...d.guardrails, max_one_offer_per_days: num0(v, 0, 90, 14) } })} style={{ width: 52, height: 36, borderRadius: 8, borderWidth: 1, borderColor: colors.borderStrong, color: colors.text, textAlign: 'center' }} /></Row>
        <Row><T v="small" style={{ flex: 1 }}>Not in the last (days before the show)</T><TextInput value={String(d.guardrails.no_offers_last_days)} keyboardType="number-pad" onChangeText={(v) => setD({ ...d, guardrails: { ...d.guardrails, no_offers_last_days: num0(v, 0, 30, 3) } })} style={{ width: 52, height: 36, borderRadius: 8, borderWidth: 1, borderColor: colors.borderStrong, color: colors.text, textAlign: 'center' }} /></Row>
        <CheckRow on locked label="Manager review before sending (always on)" />
      </Card>
      <Card>
        <T v="overline">Fan app preview</T>
        <View style={{ borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12, gap: 4 }}>
          <T v="micro" color={colors.accent}>{d.type === 'offer' && d.offer ? `${KINDS.find((k) => k.value === d.offer!.kind)?.label.toUpperCase()} · ${d.offer.window_hours}h` : 'NOTIFICATION'}</T>
          <T v="smallStrong">{fill(d.message.title) || 'Title'}</T>
          <T v="caption">{fill(d.message.body) || 'Text'}</T>
        </View>
      </Card>
      {problem ? <T v="micro">{problem}</T> : null}
      <Button label="Save template" icon="check" disabled={!!problem} loading={save.isPending} onPress={() => save.mutate()} />
      {t ? <Button label="Send test to my Fan app" tone="secondary" icon="bell" loading={test.isPending} onPress={() => test.mutate()} /> : null}
      {t ? <Button small tone="ghost" label="Delete template" onPress={() => setDel(true)} /> : null}
      <Confirm visible={del} title={`Delete “${t?.name ?? ''}”?`} body="Disco stops suggesting it. Campaigns already sent keep their results." confirm="Delete" danger busy={remove.isPending} onConfirm={() => remove.mutate()} onClose={() => setDel(false)} />
    </Screen>
  );
}
