import { ScrollView, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { RootParamList } from '../nav';
import { useApi } from '../lib/api';
import { changeText } from '@shared/copy';
import { errorText, useEntry } from '../lib/guard';
import { BackButton, Shell, useLayout } from '../ui/shell';
import { AiTag, Card, KpiTile, LineChart, ProgressBar, ScreenState, pagePad, type } from '../ui/ui';
import { colors } from '../ui/tokens';

export function SongScreen({ route, navigation }: NativeStackScreenProps<RootParamList, 'Song'>) {
  useEntry('app');
  const api = useApi();
  const { desktop } = useLayout();
  const song = useQuery({ queryKey: qk.artist.song(route.params.id), queryFn: () => api.artist.song(route.params.id) });
  const data = song.data;
  return (
    <Shell tabs={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <ScreenState loading={song.isLoading} error={song.isError ? errorText(song.error) : null} onRetry={() => { void song.refetch(); }}>
          {data ? (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <BackButton onPress={() => navigation.goBack()} />
                <View style={{ flex: 1 }}>
                  <Text style={type.h1}>{data.title}</Text>
                  <Text style={type.caption}>{data.subtitle}{data.demoData ? ' · Demo data' : ''}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {data.kpis.map((kpi) => (
                  <View key={kpi.key} style={{ flexGrow: 1, minWidth: 140, gap: 4 }}>
                    <KpiTile label={kpi.label} value={format.compact(kpi.metric.value)} change={changeText(kpi.metric.change)} />
                    {kpi.sub ? <Text style={type.micro}>{kpi.sub}</Text> : null}
                  </View>
                ))}
              </View>
              {data.daily.length ? (
                <Card>
                  <Text style={type.smallStrong}>Daily plays</Text>
                  <LineChart
                    you={data.daily.map((day) => day.plays)}
                    compare={data.previousReleaseTitle ? data.daily.map((day) => day.previousRelease) : undefined}
                    labels={data.daily.map((day) => day.label)}
                    names={[data.title, data.previousReleaseTitle ? `"${data.previousReleaseTitle}" at the same age` : undefined]}
                  />
                  {data.previousReleaseTitle ? <Text style={type.micro}>Dashed line: {data.previousReleaseTitle}</Text> : null}
                  {data.annotation ? <Text style={type.caption}>{data.annotation}</Text> : null}
                </Card>
              ) : null}
              {data.spotifySources.length ? (
                <Card>
                  <Text style={type.smallStrong}>Spotify sources</Text>
                  {data.spotifySources.map((source) => (
                    <View key={source.label} style={{ gap: 5 }}>
                      <View style={{ flexDirection: 'row' }}>
                        <Text style={[type.caption, { color: colors.text, flex: 1 }]}>{source.label}</Text>
                        <Text style={type.caption}>{Math.round(source.sharePct)}%</Text>
                      </View>
                      <ProgressBar value={source.sharePct} />
                    </View>
                  ))}
                </Card>
              ) : null}
              {data.playlists.length ? (
                <Card>
                  <Text style={type.smallStrong}>Playlists</Text>
                  {data.playlists.map((list) => (
                    <View key={list.name}>
                      <Text style={type.smallStrong}>{list.name}</Text>
                      <Text style={type.micro}>{list.kind}{list.detail ? ` · ${list.detail}` : ''}</Text>
                    </View>
                  ))}
                </Card>
              ) : null}
              {data.shazamCities.length ? (
                <Card>
                  <Text style={type.smallStrong}>Shazam cities</Text>
                  <Text style={type.micro}>Shazam counts by city. This is not where ticket buyers live.</Text>
                  {data.shazamCities.map((city) => (
                    <View key={city.city} style={{ flexDirection: 'row' }}>
                      <Text style={[type.caption, { color: colors.text, flex: 1 }]}>{city.city}</Text>
                      <Text style={type.caption}>{format.compact(city.count)}</Text>
                    </View>
                  ))}
                </Card>
              ) : null}
              {data.tiktok ? (
                <Card>
                  <Text style={type.smallStrong}>TikTok</Text>
                  <Text style={type.caption}>{data.tiktok.body}</Text>
                  <Text style={type.micro}>{data.tiktok.source}</Text>
                </Card>
              ) : null}
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[type.caption, { flex: 1 }]}>What the numbers say</Text>
                  {data.whatTheNumbersSay.ai ? <AiTag /> : null}
                </View>
                {data.whatTheNumbersSay.bullets.map((bullet) => <Text key={bullet} style={[type.caption, { color: colors.text }]}>• {bullet}</Text>)}
                <Text style={type.micro}>{data.whatTheNumbersSay.label} · {data.source}</Text>
              </Card>
            </View>
          ) : null}
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}
