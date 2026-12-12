import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { qk } from '@client';
import type { Nav, RootParamList } from '../nav';
import { useApi } from '../lib/api';
import { errorText, useEntry } from '../lib/guard';
import { BackButton, Shell, SignOutLink, useLayout } from '../ui/shell';
import { Icon } from '../ui/icons';
import { Card, EmptyCard, ScreenState, pagePad, type } from '../ui/ui';
import { colors } from '../ui/tokens';

export function FootageScreen() {
  const { auth } = useEntry('app');
  const api = useApi();
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const shows = useQuery({ queryKey: qk.footage.artistShows, queryFn: () => api.footage.artistShows(), enabled: !!auth.token });
  return (
    <Shell>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <Text style={type.h1}>Footage</Text>
        <Text style={type.caption}>Clips from your shows · Demo data</Text>
        <ScreenState
          loading={shows.isLoading}
          error={shows.isError ? errorText(shows.error) : null}
          onRetry={() => { void shows.refetch(); }}
          empty={!shows.data?.shows.length ? <EmptyCard title="No footage yet" body="Clips from your first label show land here." /> : undefined}
        >
          <View style={{ gap: 8 }}>
            {shows.data?.shows.map((show) => (
              <Pressable key={show.showId} onPress={() => nav.navigate('FootageShow', { showId: show.showId })}>
                <Card>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={type.smallStrong}>{show.label}</Text>
                      <Text style={type.micro}>{show.date} · {show.clips} clips</Text>
                    </View>
                    {show.isNew ? <Text style={[type.micro, { color: colors.onAccent, backgroundColor: colors.accent, overflow: 'hidden', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }]}>New</Text> : null}
                  </View>
                </Card>
              </Pressable>
            ))}
            <SignOutLink />
          </View>
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}

export function FootageShowScreen({ route, navigation }: NativeStackScreenProps<RootParamList, 'FootageShow'>) {
  useEntry('app');
  const api = useApi();
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const show = useQuery({ queryKey: qk.footage.artistShow(route.params.showId), queryFn: () => api.footage.artistShow(route.params.showId) });
  const data = show.data;
  return (
    <Shell tabs={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <ScreenState loading={show.isLoading} error={show.isError ? errorText(show.error) : null} onRetry={() => { void show.refetch(); }}>
          {data ? (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <BackButton onPress={() => navigation.goBack()} />
                <View style={{ flex: 1 }}>
                  <Text style={type.h2}>{data.label}</Text>
                  <Text style={type.caption}>{data.aiPicked} picked to post</Text>
                </View>
              </View>
              {data.clips.length === 0 ? <EmptyCard title="No clips yet" body="Clips appear here after the show is filmed." /> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {data.clips.map((clip) => (
                  <Pressable key={clip.mediaId} onPress={() => nav.navigate('Clip', { showId: data.showId, mediaId: clip.mediaId })} style={{ width: desktop ? 180 : '48%', gap: 8 }}>
                    <View style={{ aspectRatio: 9 / 16, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.purpleSurface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                      {clip.posterUrl ? <Image source={{ uri: clip.posterUrl }} style={{ position: 'absolute', width: '100%', height: '100%' }} /> : null}
                      <Icon name="play" color={colors.text} />
                      {clip.readyToPost ? <Text style={{ position: 'absolute', top: 8, left: 8, backgroundColor: colors.accent, color: colors.onAccent, fontSize: 11, borderRadius: 6, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2 }}>Ready to post</Text> : null}
                      {clip.durationLabel ? <Text style={[type.micro, { position: 'absolute', right: 8, bottom: 8, backgroundColor: '#00000099', paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' }]}>{clip.durationLabel}</Text> : null}
                    </View>
                    <Text style={type.caption}>{clip.title}</Text>
                    <Text style={type.micro}>{[clip.aspect, clip.resolution, clip.camera].filter(Boolean).join(' · ')}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={type.micro}>{data.privacyNote}</Text>
            </View>
          ) : null}
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}

export function ClipScreen({ route, navigation }: NativeStackScreenProps<RootParamList, 'Clip'>) {
  useEntry('app');
  const api = useApi();
  const { desktop } = useLayout();
  const show = useQuery({ queryKey: qk.footage.artistShow(route.params.showId), queryFn: () => api.footage.artistShow(route.params.showId) });
  const clip = show.data?.clips.find((item) => item.mediaId === route.params.mediaId);
  return (
    <Shell tabs={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <ScreenState loading={show.isLoading} error={show.isError ? errorText(show.error) : null} onRetry={() => { void show.refetch(); }} empty={!show.isLoading && !clip ? <EmptyCard title="Clip not found" body="It may have been removed." /> : undefined}>
          {clip ? (
            <View style={{ gap: 12, maxWidth: 420 }}>
              <BackButton onPress={() => navigation.goBack()} />
              <View style={{ aspectRatio: 9 / 16, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.purpleSurface, alignItems: 'center', justifyContent: 'center' }}>
                {clip.posterUrl ? <Image source={{ uri: clip.posterUrl }} style={{ position: 'absolute', width: '100%', height: '100%' }} /> : null}
                <Icon name="play" color={colors.text} size={36} />
              </View>
              <Text style={type.h2}>{clip.title}</Text>
              <Text style={type.caption}>{[clip.durationLabel, clip.aspect, clip.resolution, clip.camera].filter(Boolean).join(' · ')}</Text>
              {clip.url ? <Text style={type.micro}>Playable file is ready.</Text> : <Text style={type.micro}>Preview only. The file is still processing.</Text>}
              {show.data ? <Text style={type.micro}>{show.data.privacyNote}</Text> : null}
            </View>
          ) : null}
        </ScreenState>
      </ScrollView>
    </Shell>
  );
}
