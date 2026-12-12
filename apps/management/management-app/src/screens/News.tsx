import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { NewsQuery } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { ago, f, num, pct } from '../lib/format';
import type { Nav, RootParamList } from '../nav';
import { NewsCard, SENT_TONE, SENTIMENT, cap } from '../ui/blocks';
import { DiscoHost } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { Button, Card, Mascot, Pill, Row, ScreenState, ShareRow, T, Tag } from '../ui/ui';

type Tone = NonNullable<NewsQuery['tone']>;
const TONES: { key: Tone; label: string }[] = [{ key: 'all', label: 'All' }, { key: 'promo', label: 'Promo' }, { key: 'positive', label: 'Positive' }, { key: 'neutral', label: 'Neutral' }, { key: 'negative', label: 'Negative' }, { key: 'risk', label: 'Risk' }];

/** News (phone 16:3958). */
export function NewsScreen() {
  const api = useApi();
  const flt = useFilters('week');
  const [tone, setTone] = useState<Tone>('all');
  const query = { ...flt.query, tone };
  const q = useQuery({ queryKey: qk.management.news(query), queryFn: () => api.m.news(query) });
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const d = q.data;
  return (
    <Screen title="News" sub={d ? `${num(d.header.mentions)} mentions · ${d.header.sources} sources` : 'Press, radio and social, analysed by AI'} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <FilterBar events={false} defaultPeriod="week" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {d ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{TONES.map((t) => <Pill key={t.key} label={`${t.label} ${d.counts[t.key]}`} on={tone === t.key} onPress={() => setTone(t.key)} />)}</ScrollView>
            <Card>
              <Row><Mascot size={18} /><T v="h3" style={{ flex: 1 }}>Today’s digest</T><T v="micro">{d.digest.label}</T></Row>
              {d.digest.bullets.map((b) => <Row key={b} gap={8} style={{ alignItems: 'flex-start' }}><View style={{ marginTop: 3 }}><Icon name="spark" size={11} color={colors.accent} /></View><T v="small" style={{ flex: 1 }}>{b}</T></Row>)}
            </Card>
            {d.items.length ? d.items.map((n) => <NewsCard key={n.id} n={n} now={opts.data?.now} />) : <Card><T v="small" color={colors.muted}>No news in this period.</T></Card>}
            <Card><T v="overline">Tone by artist</T>{d.toneByArtist.map((t) => <ShareRow key={t.artist} label={t.artist} pct={t.okPct} value={`${pct(t.okPct)} positive`} tone={t.okPct < 60 ? 'danger' : 'accent'} />)}</Card>
          </>
        ) : null}
      </ScreenState>
    </Screen>
  );
}

/** News detail (phone 16:4233). "Share with the team" is not built: the platform cannot post to channels. */
export function NewsDetailScreen() {
  const { id } = useRoute<RouteProp<RootParamList, 'NewsDetail'>>().params;
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigation<Nav>();
  const q = useQuery({ queryKey: qk.management.newsItem(id), queryFn: () => api.m.newsItem(id) });
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const watch = useMutation({ mutationFn: () => api.m.watchStory(id), onSuccess: (r) => { void qc.invalidateQueries({ queryKey: qk.management.newsItem(id) }); toast(r.watched ? 'Watching this story.' : 'No longer watching this story.'); } });
  const draft = useMutation({ mutationFn: (templateId: string) => api.m.draftCampaign({ templateId, alertKey: q.data?.actions.alertKey ?? undefined, artistId: q.data?.item.artistId ?? undefined }), onSuccess: (c) => nav.navigate('Campaign', { id: c.id }), onError: (e) => toast(errorText(e)) });
  const d = q.data;
  const max = Math.max(1, ...(d?.timeline.points.map((p) => p.n) ?? [1]));
  const sTone = d ? (d.item.sentiment < -0.1 ? colors.danger : d.item.sentiment > 0.1 ? colors.good : colors.muted) : colors.muted;
  return (
    <DiscoHost scope={{ newsId: id }}>
      {(fab) => (
        <Screen back title={d?.item.headline ?? 'News'} sub={d ? `${d.item.source} · first seen ${ago(d.item.publishedAt, opts.data?.now)} ago` : null} overlay={fab}>
          <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
            {d ? (
              <>
                <Card>
                  <Row><Tag label={SENTIMENT[d.item.category]} tone={SENT_TONE[d.item.category]} icon="spark" /><T v="caption" style={{ flex: 1 }}>{cap(d.item.sourceType)} · {d.item.kind}</T></Row>
                  <T v="body">“{d.item.body}”</T>
                  <T v="micro">{[d.item.author, d.item.stat].filter(Boolean).join(' · ')}</T>
                  {d.item.url ? <Button small tone="secondary" label="Open original" onPress={() => void Linking.openURL(d.item.url!)} /> : null}
                </Card>
                <Card selected>
                  <Row><Icon name="spark" size={14} color={colors.accent} /><T v="h3" style={{ flex: 1 }}>AI overview</T><T v="micro">{d.analysis.aiAnalysed ? 'AI read' : 'From your data'}</T></Row>
                  {d.analysis.overview.map((b) => <Row key={b} gap={8} style={{ alignItems: 'flex-start' }}><Icon name="check" size={14} color={colors.accent} /><T v="small" style={{ flex: 1 }}>{b}</T></Row>)}
                </Card>
                <Card>
                  <T v="overline">{d.timeline.title}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 100 }}>
                    {d.timeline.points.map((p, i) => <View key={p.at} style={{ flex: 1, height: `${Math.max(3, (p.n / max) * 100)}%`, borderRadius: 3, backgroundColor: i >= d.timeline.points.length * 0.6 && d.trend === 'spreading' ? colors.danger : colors.compare }} />)}
                  </View>
                </Card>
                <Card>
                  <T v="overline">Assessment</T>
                  <Row><T v="small" style={{ flex: 1 }}>Sentiment</T><T v="smallStrong" color={sTone}>{d.item.sentiment > 0 ? '+' : ''}{d.item.sentiment.toFixed(1)}</T></Row>
                  <Row><T v="caption" style={{ flex: 1 }}>Risk level</T><T v="small">{cap(d.item.risk)}{d.trend ? ` · ${d.trend}` : ''}</T></Row>
                  {d.analysis.likelyImpact ? <Row style={{ alignItems: 'flex-start' }}><T v="caption" style={{ flex: 1 }}>Likely impact</T><T v="small" style={{ flex: 2, textAlign: 'right' }}>{d.analysis.likelyImpact}</T></Row> : null}
                  <Row><T v="caption" style={{ flex: 1 }}>Reach so far</T><T v="small">{d.item.reach != null ? `≈${f.compact(d.item.reach)} people` : d.item.stat}</T></Row>
                </Card>
                <Card selected>
                  <Row><Mascot size={18} /><T v="h3">What you can do here</T></Row>
                  {d.actions.push ? (
                    <Pressable onPress={() => draft.mutate(d.actions.push!.templateId)} disabled={draft.isPending} style={{ borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12, gap: 4 }}>
                      <T v="smallStrong">Push an update to {d.item.artist ?? 'the artist'}’s Fan app followers</T>
                      <T v="caption">{num(d.actions.followers)} followers · Disco drafts the text, you edit and send</T>
                    </Pressable>
                  ) : null}
                  {d.actions.offer ? <Pressable onPress={() => draft.mutate(d.actions.offer!.templateId)} disabled={draft.isPending} style={{ borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, padding: 12, gap: 4 }}><T v="smallStrong">Make an in-app offer</T><T v="caption">From “{d.actions.offer.template}”</T></Pressable> : null}
                  <Pressable onPress={() => watch.mutate()} disabled={watch.isPending} style={{ borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, padding: 12, gap: 4 }}>
                    <T v="smallStrong">{d.item.watched ? 'Watching this story' : 'Watch this story'}</T><T v="caption">{d.item.watched ? 'Tap to stop watching' : 'Alert me if a news outlet or radio picks it up'}</T>
                  </Pressable>
                </Card>
              </>
            ) : null}
          </ScreenState>
        </Screen>
      )}
    </DiscoHost>
  );
}
