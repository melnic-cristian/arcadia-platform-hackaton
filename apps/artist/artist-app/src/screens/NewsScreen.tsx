import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { qk } from '@client';
import type { ToneId as NewsTone } from '@shared/copy';
import type { Nav, RootParamList } from '../nav';
import { useApi } from '../lib/api';
import { errorText, useEntry } from '../lib/guard';
import { BackButton, Shell, SignOutLink, useLayout } from '../ui/shell';
import { AiTag, Card, EmptyCard, ScreenState, Tag, pagePad, type } from '../ui/ui';
import { colors } from '../ui/tokens';

const TONES: { id: NewsTone; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'positive', label: 'Positive' },
  { id: 'promo', label: 'Promo' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'heads_up', label: 'Heads-up' },
];

function toneOf(value: string | undefined): NewsTone {
  return TONES.some((tone) => tone.id === value) ? value as NewsTone : 'all';
}

function tagTone(category: string): 'good' | 'accent' | 'muted' | 'danger' {
  if (category === 'positive') return 'good';
  if (category === 'promo') return 'accent';
  if (category === 'heads_up') return 'danger';
  return 'muted';
}

export function NewsScreen({ route, navigation }: NativeStackScreenProps<RootParamList, 'News'>) {
  const { auth } = useEntry('app');
  const api = useApi();
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const tone = toneOf(route.params?.tone);
  const news = useQuery({ queryKey: qk.artist.news(tone), queryFn: () => api.artist.news(tone), enabled: !!auth.token });
  const data = news.data;
  return (
    <Shell>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <Text style={type.h1}>News about you</Text>
        <Text style={type.caption}>{data ? `${data.weekCount} mentions this week` : 'Mentions'} · Demo data</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {TONES.map((item) => {
            const on = item.id === tone;
            const count = data?.counts[item.id];
            return (
              <Pressable key={item.id} onPress={() => navigation.setParams({ tone: item.id })} style={{ borderWidth: 1, borderColor: on ? colors.accent : colors.borderStrong, backgroundColor: on ? colors.accentSoft : 'transparent', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={[type.caption, { color: on ? colors.accent : colors.muted }]}>{item.label}{count != null ? ` ${count}` : ''}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScreenState loading={news.isLoading} error={news.isError ? errorText(news.error) : null} onRetry={() => { void news.refetch(); }} empty={data && data.items.length === 0 ? <EmptyCard title="Nothing here" body="No stories in this category." /> : undefined}>
          <View style={{ gap: 12 }}>
            {data?.items.map((item) => (
              <Pressable key={item.id} onPress={() => nav.navigate('NewsDetail', { id: item.id })}>
                <Card>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Tag label={item.categoryLabel} tone={tagTone(item.category)} />
                    <Text style={[type.micro, { flex: 1 }]}>{item.sourceType}</Text>
                    <Text style={type.micro}>{item.ageLabel}</Text>
                  </View>
                  <Text style={type.smallStrong}>{item.headline}</Text>
                  <Text style={type.caption}>AI: {item.aiSummary}</Text>
                  <Text style={type.micro}>{item.source}{item.reachLabel ? ` · ${item.reachLabel}` : ''}</Text>
                </Card>
              </Pressable>
            ))}
            {data ? <Text style={type.micro}>{data.footer}</Text> : null}
            <SignOutLink />
          </View>
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}

export function NewsDetailScreen({ route, navigation }: NativeStackScreenProps<RootParamList, 'NewsDetail'>) {
  useEntry('app');
  const api = useApi();
  const { desktop } = useLayout();
  const story = useQuery({ queryKey: qk.artist.newsItem(route.params.id), queryFn: () => api.artist.newsItem(route.params.id) });
  const data = story.data;
  return (
    <Shell tabs={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <ScreenState loading={story.isLoading} error={story.isError ? errorText(story.error) : null} onRetry={() => { void story.refetch(); }}>
          {data ? (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <BackButton onPress={() => navigation.goBack()} />
                <Tag label={data.categoryLabel} tone={tagTone(data.category)} />
              </View>
              <Text style={type.h1}>{data.headline}</Text>
              <Text style={type.caption}>{data.source} · {data.ageLabel}{data.reachLabel ? ` · ${data.reachLabel}` : ''}</Text>
              {data.excerpt ? <Text style={type.body}>{data.excerpt}</Text> : null}
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[type.caption, { flex: 1 }]}>{data.overview.label}</Text>
                  {data.overview.ai ? <AiTag /> : null}
                </View>
                {data.overview.bullets.length === 0 ? <Text style={type.caption}>No summary yet.</Text> : null}
                {data.overview.bullets.map((bullet) => <Text key={bullet} style={[type.caption, { color: colors.text }]}>• {bullet}</Text>)}
                <Text style={type.micro}>Sentiment: {data.sentiment.label}</Text>
              </Card>
              {data.otherOutlets.length ? (
                <Card>
                  <Text style={type.smallStrong}>Also reported by</Text>
                  {data.otherOutlets.map((outlet) => <Text key={outlet} style={type.caption}>{outlet}</Text>)}
                </Card>
              ) : null}
              {data.originalUrl ? <Text style={type.micro}>Original: {data.originalUrl}</Text> : null}
              <Text style={type.micro}>{data.footer}</Text>
            </View>
          ) : null}
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}
