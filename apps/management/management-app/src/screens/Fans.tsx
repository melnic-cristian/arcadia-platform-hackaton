import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { f, lei, num, pct } from '../lib/format';
import type { Nav } from '../nav';
import { FilterBar } from '../ui/Filters';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { AiLine, Button, Card, KpiGrid, KpiTile, Row, ScreenState, ShareRow, T } from '../ui/ui';

const TIER_COLOR: Record<string, string> = { Gold: colors.accent, Silver: colors.purpleText, Fan: colors.compare };

/** Fans & loyalty (phone 16:4296). No "Clips shared" or "Reward Gold fans" (not in the API); top fans are pseudonymous. */
export function FansScreen() {
  const api = useApi();
  const toast = useToast();
  const nav = useNavigation<Nav>();
  const flt = useFilters('quarter');
  const q = useQuery({ queryKey: qk.management.fans(flt.query), queryFn: () => api.m.fans(flt.query) });
  const gold = useMutation({ mutationFn: () => api.m.goldOffer(), onSuccess: (c) => nav.navigate('Campaign', { id: c.id }), onError: (e) => toast(errorText(e)) });
  const d = q.data;
  const maxCity = Math.max(1, ...(d?.cities.map((c) => c.listeners) ?? [1]));
  return (
    <Screen title="Fans & loyalty" sub="What fans do in the Fan app" onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <FilterBar events={false} defaultPeriod="quarter" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {d ? (
          <>
            <KpiGrid>
              <KpiTile label="Fan app users" value={f.compact(d.kpis.users.value)} sub={`+${num(d.kpis.users.newInPeriod)} new`} tone="good" />
              <KpiTile label="Active last 30 days" value={f.compact(d.kpis.active30.value)} sub={`${pct(d.kpis.active30.pct)} of users`} tone="good" />
              <KpiTile label="Repeat attendance" value={pct(d.kpis.repeat.pct)} sub="came to 2+ shows" tone="good" />
              <KpiTile label="Gold fans" value={f.number(d.kpis.gold.value)} sub={`${pct(d.kpis.gold.pct)} of users`} tone="good" />
            </KpiGrid>
            <Card>
              <T v="h3">Loyalty tiers</T>
              <View style={{ flexDirection: 'row', gap: 3, height: 8 }}>{d.tiers.map((t) => <View key={t.tier} style={{ flex: Math.max(1, t.sharePct), backgroundColor: TIER_COLOR[t.tier], borderRadius: 4 }} />)}</View>
              {d.tiers.map((t) => (
                <View key={t.tier} style={{ gap: 2, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Row><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: TIER_COLOR[t.tier] }} /><T v="smallStrong" style={{ flex: 1 }}>{t.tier} · {num(t.users)} · {pct(t.sharePct)}</T></Row>
                  <T v="micro">{t.showsPerYear.toFixed(1)} shows a year · add-ons {pct(t.addonAttachPct)} · offers {t.offerConversionPct != null ? pct(t.offerConversionPct, 1) : '—'} · {t.avgSpendLei != null ? lei(t.avgSpendLei) : '—'} avg</T>
                </View>
              ))}
            </Card>
            <Card><Row><T v="overline" style={{ flex: 1 }}>What Disco noticed</T><T v="micro">{d.insights.label}</T></Row>{d.insights.bullets.map((b) => <AiLine key={b}>{b}</AiLine>)}</Card>
            <Card><T v="overline">Top streaming cities · all artists</T>{d.cities.map((c) => <ShareRow key={c.city} label={c.city} pct={(c.listeners / maxCity) * 100} value={f.compact(c.listeners)} />)}<T v="micro">{d.citiesLabel}</T></Card>
            <Card>
              <T v="overline">Most engaged fans</T>
              {d.topFans.map((t) => <View key={t.tag}><T v="smallStrong">Fan {t.tag.replace(/^FAN-/, '#')} · {t.tier}</T><T v="micro">{t.shows} shows · {t.addons} add-ons</T></View>)}
              <T v="micro">Fan IDs are pseudonymous. Personal data stays in the Fan app.</T>
            </Card>
            <Button icon="star" label={gold.isPending ? 'Preparing…' : 'Create Gold-only offer'} loading={gold.isPending} onPress={() => gold.mutate()} />
          </>
        ) : null}
      </ScreenState>
    </Screen>
  );
}
