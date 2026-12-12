import { useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { artistPhoto, imageSource } from '@ui/photos';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { RosterView, Signings } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { f, initials, lei, num, pct } from '../lib/format';
import type { Nav } from '../nav';
import { FilterBar } from '../ui/Filters';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { AiLine, Button, Card, Pill, ProgressBar, Row, ScreenState, T } from '../ui/ui';

type R = RosterView['rows'][number];
const SORTS: { key: keyof R; label: string }[] = [
  { key: 'avgSellThrough', label: 'Sell-through' }, { key: 'monthlyListeners', label: 'Listeners' }, { key: 'growthPct', label: 'Growth' },
  { key: 'ticketRevenueLei', label: 'Revenue' }, { key: 'followers', label: 'Followers' },
];

/** Roster (phone 46:6084): one card per artist, sortable; new signings show their onboarding. */
export function RosterScreen() {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const flt = useFilters('90d');
  const roster = useQuery({ queryKey: qk.management.roster(flt.query), queryFn: () => api.m.roster(flt.query) });
  const signings = useQuery({ queryKey: qk.management.signings, queryFn: () => api.m.signings() });
  const [sort, setSort] = useState<keyof R>('avgSellThrough');
  const rows = [...(roster.data?.rows ?? [])].sort((a, b) => Number(!!a.onboarding) - Number(!!b.onboarding) || ((b[sort] as number | null) ?? -1e9) - ((a[sort] as number | null) ?? -1e9));
  return (
    <Screen back title="Roster" sub={roster.data ? `${roster.data.rows.length} artists${roster.data.demoData ? ' · Demo data' : ''}` : 'Your artists side by side'} onRefresh={() => { void roster.refetch(); void signings.refetch(); }} refreshing={roster.isRefetching}>
      {signings.data?.items.map((s) => <Onboarding key={s.artistId} s={s} onAddEvent={() => nav.navigate('AddEvent', { artistId: s.artistId })} />)}
      <FilterBar events={false} defaultPeriod="90d" />
      <Row style={{ flexWrap: 'wrap' }}>{SORTS.map((s) => <Pill key={s.key} label={s.label} on={sort === s.key} onPress={() => setSort(s.key)} />)}</Row>
      <ScreenState loading={roster.isPending} error={roster.isError ? errorText(roster.error) : null} onRetry={() => void roster.refetch()}>
        {rows.map((r) => <ArtistCard key={r.id} r={r} />)}
        {roster.data?.insights.bullets.length ? <Card>{roster.data.insights.bullets.map((b) => <AiLine key={b}>{b}</AiLine>)}</Card> : null}
        {roster.data?.footnote ? <T v="micro">{roster.data.footnote}</T> : null}
      </ScreenState>
    </Screen>
  );
}

function ArtistCard({ r }: { r: R }) {
  const pending = !!r.onboarding;
  const photo = artistPhoto(r.id);
  const sellTone = r.avgSellThrough == null ? 'accent' : r.avgSellThrough < 50 ? 'danger' : r.avgSellThrough < 70 ? 'warning' : 'accent';
  const stat = (label: string, value: string, color?: string) => <View style={{ flexBasis: '30%', flexGrow: 1 }}><T v="micro">{label}</T><T v="smallStrong" color={color}>{value}</T></View>;
  return (
    <Card selected={pending} style={pending ? { backgroundColor: colors.accentSoft } : undefined}>
      <Row gap={10}>
        <View style={styles.avatar}>
          {photo != null ? <Image source={imageSource(photo)} style={styles.avatarImage} resizeMode="cover" accessible={false} /> : <T v="micro" color={colors.purpleText}>{initials(r.name)}</T>}
        </View>
        <View style={{ flex: 1 }}><T v="bodyStrong">{r.name}</T><T v="micro" color={pending ? colors.accent : colors.muted}>{pending ? `New signing · ${r.onboarding!.done} of ${r.onboarding!.total} steps` : r.genre ?? ''}</T></View>
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {stat('Monthly listeners', r.monthlyListeners != null ? f.compact(r.monthlyListeners) : pending ? 'Waiting for data' : '—')}
        {stat('30-day growth', r.growthPct != null ? f.signedPercent(r.growthPct) : '—', r.growthPct == null ? undefined : r.growthPct >= 0 ? colors.good : colors.danger)}
        {stat('Upcoming shows', r.upcomingShows ? String(r.upcomingShows) : pending ? 'None yet' : '0')}
        {stat('Ticket revenue', r.ticketRevenueLei ? lei(r.ticketRevenueLei) : '—')}
        {stat('Fan app followers', r.followers ? num(r.followers) : pending ? 'Pending' : '0')}
        {stat('News tone', r.newsTonePct != null ? `${pct(r.newsTonePct)} positive` : '—', r.newsTonePct != null && r.newsTonePct < 60 ? colors.danger : undefined)}
      </View>
      {r.avgSellThrough != null ? <View style={{ gap: 4 }}><Row><T v="micro" style={{ flex: 1 }}>Avg. sell-through</T><T v="micro">{pct(r.avgSellThrough)}</T></Row><ProgressBar value={r.avgSellThrough} tone={sellTone} /></View> : null}
      {r.lastRelease ? <T v="micro">Last release: {r.lastRelease.title}{r.lastRelease.changePct != null ? ` · ${f.signedPercent(r.lastRelease.changePct)} vs previous, first 28 days` : ''}</T> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 34, height: 34, flexShrink: 0, borderRadius: 17, backgroundColor: colors.purpleSurface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});

function Onboarding({ s, onAddEvent }: { s: Signings['items'][number]; onAddEvent: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const done = () => { void qc.invalidateQueries({ queryKey: qk.management.signings }); void qc.invalidateQueries({ queryKey: ['management', 'roster'] }); };
  const resend = useMutation({ mutationFn: () => api.m.resendInvite(s.artistId), onSuccess: () => { done(); toast('Invite sent again.'); }, onError: (e) => toast(errorText(e)) });
  const page = useMutation({ mutationFn: () => api.m.createFanPage(s.artistId), onSuccess: () => { done(); toast(`${s.name} now has a Fan app page.`); }, onError: (e) => toast(errorText(e)) });
  return (
    <Card selected>
      <T v="smallStrong">New signing from Talent scout: {s.name}</T>
      <T v="caption">{s.banner}</T>
      <Row><View style={{ flex: 1 }}><ProgressBar value={(s.done / s.total) * 100} /></View><T v="caption">{s.done} of {s.total}</T></Row>
      {s.steps.map((st) => (
        <Row key={st.step} gap={10} style={{ alignItems: 'flex-start' }}>
          <Icon name={st.status === 'done' ? 'check' : st.status === 'waiting' ? 'clock' : 'user'} size={18} color={st.status === 'done' ? colors.good : st.status === 'waiting' ? colors.warning : colors.muted} />
          <View style={{ flex: 1 }}><T v="smallStrong">{st.title}</T><T v="caption">{st.detail}</T></View>
          {st.action === 'view_scout_profile' && st.actionUrl && /^https?:/.test(st.actionUrl) ? <Button small tone="ghost" label="Profile" onPress={() => void Linking.openURL(st.actionUrl!)} /> : null}
          {st.action === 'resend_invite' ? <Button small tone="ghost" label="Resend" loading={resend.isPending} onPress={() => resend.mutate()} /> : null}
          {st.action === 'create_fan_page' ? <Button small label="Create page" loading={page.isPending} onPress={() => page.mutate()} /> : null}
          {st.action === 'add_event' ? <Button small tone="secondary" label="Add event" onPress={onAddEvent} /> : null}
        </Row>
      ))}
    </Card>
  );
}
