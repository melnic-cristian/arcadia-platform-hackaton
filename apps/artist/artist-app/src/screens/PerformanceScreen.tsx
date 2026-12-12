import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { format, qk } from '@client';
import type { Channel } from '@contracts/artist';
import type { Nav, RootParamList } from '../nav';
import { useApi } from '../lib/api';
import { changeText } from '@shared/copy';
import { errorText, useEntry } from '../lib/guard';
import { Shell, SignOutLink, useLayout } from '../ui/shell';
import { Icon } from '../ui/icons';
import { AiTag, Card, EmptyCard, KpiTile, LineChart, ProgressBar, ScreenState, pagePad, type } from '../ui/ui';
import { colors } from '../ui/tokens';

const VIEWS: { id: Channel; label: string }[] = [
  { id: 'all', label: 'All channels' },
  { id: 'spotify', label: 'Spotify' },
  { id: 'apple_music', label: 'Apple Music' },
  { id: 'youtube', label: 'YouTube' },
];

function asChannel(value: string | undefined): Channel {
  return VIEWS.some((view) => view.id === value) ? value as Channel : 'all';
}

export function PerformanceScreen({ route, navigation }: NativeStackScreenProps<RootParamList, 'Performance'>) {
  const { auth } = useEntry('app');
  const api = useApi();
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const channel = asChannel(route.params?.channel);
  const index = VIEWS.findIndex((view) => view.id === channel);
  const perf = useQuery({
    queryKey: qk.artist.performance(channel),
    queryFn: () => api.artist.performance(channel),
    enabled: !!auth.token,
  });

  function step(delta: number) {
    const next = VIEWS[(index + delta + VIEWS.length) % VIEWS.length];
    navigation.setParams({ channel: next.id });
  }

  const data = perf.data;
  return (
    <Shell>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <Text style={type.h1}>My performance</Text>
        <Text style={type.caption}>{data?.periodLabel ?? 'Last 28 days'}{data?.demoData === false ? '' : ' · Demo data'}</Text>
        <View style={{ alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 6 }}>
            <Pressable onPress={() => step(-1)} style={switchBtn}><Text style={type.body}>‹</Text></Pressable>
            <View style={{ minWidth: 150, alignItems: 'center' }}>
              <Text style={type.smallStrong}>{data?.channelLabel ?? VIEWS[index].label}</Text>
              <Text style={type.micro}>View {index + 1} of {VIEWS.length}</Text>
            </View>
            <Pressable onPress={() => step(1)} style={switchBtn}><Text style={type.body}>›</Text></Pressable>
          </View>
        </View>
        <ScreenState loading={perf.isLoading} error={perf.isError ? errorText(perf.error) : null} onRetry={() => { void perf.refetch(); }} empty={!data || (data.kpis.length === 0) ? <EmptyCard title="Your numbers arrive tomorrow" body="First sync runs at 06:00." /> : undefined}>
          {data && data.kpis.length ? (
            <View style={{ gap: 12 }}>
              {data.callout ? (
                <Card style={{ borderLeftWidth: 3, borderColor: colors.accent }}>
                  <Text style={type.smallStrong}>{data.callout.title}</Text>
                  <Text style={type.caption}>{data.callout.body}</Text>
                </Card>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {data.kpis.map((kpi) => (
                  <KpiTile key={kpi.key} label={kpi.label} value={format.compact(kpi.metric.value)} change={changeText(kpi.metric.change)} />
                ))}
              </View>
              {data.weekly.length ? (
                <Card>
                  <Text style={type.smallStrong}>Weekly</Text>
                  <LineChart you={data.weekly.map((w) => w.you)} compare={data.weekly.map((w) => w.average)} labels={data.weekly.map((w) => w.week)} names={['You', `Your ${data.weekly.length}-week average`]} />
                  {data.weeklyAnnotation ? <Text style={type.caption}>{data.weeklyAnnotation}</Text> : null}
                </Card>
              ) : null}
              <Card>
                <Text style={type.smallStrong}>Top listener cities</Text>
                {data.topCities.length === 0 ? <Text style={type.caption}>No city data for this channel yet.</Text> : null}
                {data.topCities.map((city) => (
                  <View key={city.city} style={{ gap: 5 }}>
                    <View style={{ flexDirection: 'row' }}>
                      <Text style={[type.caption, { flex: 1, color: colors.text }]}>{city.city}</Text>
                      <Text style={type.caption}>{Math.round(city.sharePct)}%</Text>
                    </View>
                    <ProgressBar value={city.sharePct} />
                  </View>
                ))}
                <Text style={type.micro}>{data.citiesSource}</Text>
              </Card>
              {channel === 'all' && data.channelShare.length ? (
                <Card>
                  <Text style={type.smallStrong}>Where plays come from</Text>
                  {data.channelShare.map((share) => (
                    <View key={share.channel} style={{ gap: 5 }}>
                      <View style={{ flexDirection: 'row' }}>
                        <Text style={[type.caption, { flex: 1, color: colors.text }]}>{share.label}</Text>
                        <Text style={type.caption}>{Math.round(share.sharePct)}%</Text>
                      </View>
                      <ProgressBar value={share.sharePct} />
                    </View>
                  ))}
                </Card>
              ) : null}
              <Card>
                <Text style={type.smallStrong}>Top songs</Text>
                {data.topSongs.length === 0 ? <Text style={type.caption}>No songs in this window.</Text> : null}
                {data.topSongs.map((song) => {
                  const delta = changeText(song.changePct);
                  return (
                    <Pressable key={song.trackId} onPress={() => nav.navigate('Song', { id: song.trackId })} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 6 }}>
                      <View style={{ width: 36, height: 36, borderRadius: 6, backgroundColor: colors.purpleSurface, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="play" color={colors.purpleText} size={14} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={type.smallStrong}>{song.title}</Text>
                        <Text style={type.micro}>{song.releasedLabel}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={type.smallStrong}>{format.compact(song.plays)}</Text>
                        {delta ? <Text style={[type.micro, { color: delta.startsWith('+') ? colors.good : delta.startsWith('−') || delta.startsWith('-') ? colors.danger : colors.muted }]}>{delta}</Text> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </Card>
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[type.caption, { flex: 1 }]}>{data.whatChanged.label === 'AI read' ? 'What changed' : data.whatChanged.label}</Text>
                  {data.whatChanged.ai ? <AiTag /> : null}
                </View>
                {data.whatChanged.bullets.map((bullet) => (
                  <Text key={bullet} style={type.caption}>• {bullet}</Text>
                ))}
                <Text style={type.micro}>{data.source}</Text>
              </Card>
              <SignOutLink />
            </View>
          ) : null}
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}

const switchBtn = { width: 32, height: 32, borderRadius: 8, backgroundColor: colors.surface2, alignItems: 'center' as const, justifyContent: 'center' as const };
