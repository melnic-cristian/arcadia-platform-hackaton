import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FootageItem } from '@contracts/footage';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { plural } from '@shared/format';
import { useSession } from '../lib/session';
import type { RootParams } from '../navigation/types';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

const GAP = 8;
const mine = () => api.footage.mine();
const KEY = ['footage', 'mine'] as const;

const clipLabel = (i: FootageItem) => (i.kind === 'video' ? `Clip ${Math.floor(i.tStart / 60)}:${String(Math.round(i.tEnd - i.tStart)).padStart(2, '0')}` : 'Photo');

/** All moments (14:459): the fan's own matches, grouped by show. Only they can see them. */
export function MomentsScreen() {
  const nav = useNavigation();
  const { user } = useSession();
  const q = useQuery({ queryKey: KEY, queryFn: mine });
  const total = q.data?.shows.reduce((n, s) => n + s.items.length, 0) ?? 0;
  return (
    <Screen nav="Moments" gap={18} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <View style={s.gap2}>
        <Text variant="h1">Moments</Text>
        <Text variant="small" tone="muted">{q.data?.shows.length ? `${plural(total, 'moment')} from ${plural(q.data.shows.length, 'show')} · only you can see them` : 'Photos and clips you appear in, from shows you attend'}</Text>
      </View>
      {q.isPending ? <Skeleton rows={2} height={150} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data.optIn || !q.data.enrolled ? (
        <Card tone="purple" style={s.gap}>
          <Icon name="camera-24" />
          <Text variant="h3">Find yourself in every show</Text>
          <Text variant="small" tone="muted">Add a photo of your face and we send you the photos and clips you appear in, from shows you had a ticket for. It is off until you turn it on.</Text>
          {!q.data.available ? <Text variant="caption" tone="purple">The footage finder is being set up for this event. Your photo is used only when it is on.</Text> : null}
          <Button label={user?.footageOptIn ? 'Add your photo' : 'Turn it on'} onPress={() => nav.navigate('PhotoOptIn')} />
        </Card>
      ) : !q.data.shows.length ? (
        <EmptyState title="No moments yet" body="Your moments arrive within 24 hours after a show you attend." />
      ) : q.data.shows.map((show) => (
        <Card key={show.showId} style={s.gap}>
          <View style={s.row}>
            <View style={s.flex}>
              <Text variant="bodyStrong" numberOfLines={1}>{show.label.split(' live at ')[0]}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>{show.label.split(' live at ')[1] ?? show.date}</Text>
            </View>
            <Chip label={show.newCount ? `${show.newCount} new` : plural(show.items.length, 'moment')} state={show.newCount ? 'accent' : 'tag'} />
          </View>
          <ThumbGrid>{(size) => show.items.map((i) => (
              <Pressable key={`${i.mediaId}-${i.tStart}`} accessibilityRole="button" accessibilityLabel={clipLabel(i)} style={[s.thumb, { width: size, height: size }]} onPress={() => nav.navigate('Moment', { showId: show.showId, mediaId: i.mediaId })}>
                {i.thumbUrl ? <Image source={{ uri: i.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                {i.kind === 'video' ? <View style={s.badge}><Text variant="micro">{clipLabel(i)}</Text></View> : <Text variant="micro" tone="subtle">{i.thumbUrl ? '' : clipLabel(i)}</Text>}
              </Pressable>
            ))}</ThumbGrid>
        </Card>
      ))}
    </Screen>
  );
}

/** Three squares per row, sized from the row's measured width; the card grows with the number of rows. */
function ThumbGrid({ children }: { children: (size: number) => React.ReactNode }) {
  const [width, setWidth] = useState(0);
  const size = width ? Math.floor((width - GAP * 2) / 3) : 0;
  return <View style={s.thumbs} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>{size ? children(size) : null}</View>;
}

/** Moment player (14:536). "Not you? Remove this moment" hides it for good. */
export function MomentScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { showId, mediaId } = useRoute<RouteProp<RootParams, 'Moment'>>().params;
  const q = useQuery({ queryKey: KEY, queryFn: mine });
  const show = q.data?.shows.find((x) => x.showId === showId);
  const item = show?.items.find((i) => i.mediaId === mediaId);
  const seen = useMutation({ mutationFn: () => api.footage.markSeen(showId), onSuccess: () => void qc.invalidateQueries({ queryKey: KEY }) });
  // A photo is shown whole, in a frame with its own shape (not taller than 4:5, so a portrait does not fill the screen).
  const photoUrl = item?.kind === 'photo' ? item.url : null;
  const [ratio, setRatio] = useState<number | null>(null);
  useEffect(() => {
    if (!photoUrl) return;
    Image.getSize(photoUrl, (w, h) => setRatio(Math.max(0.8, w / h)), () => setRatio(null));
  }, [photoUrl]);
  useEffect(() => {
    if (show?.newCount) seen.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showId, show?.newCount]);
  const hide = useMutation({
    mutationFn: () => api.footage.hide(mediaId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: qk.fan.home });
      nav.goBack();
    },
  });

  if (q.isPending) return <Screen nav="Moments"><Skeleton rows={1} height={440} /></Screen>;
  if (!item || !show) return <Screen nav="Moments"><AppBar title="Moment" /><ErrorState error={q.error ?? new Error('This moment is no longer available.')} onRetry={() => q.refetch()} /></Screen>;
  const [artist, place] = show.label.split(' live at ');
  return (
    <Screen nav="Moments" gap={18} footer={
      <Pressable accessibilityRole="button" onPress={() => hide.mutate()} disabled={hide.isPending}>
        <Text variant="smallStrong" tone="muted" align="center">{hide.isPending ? 'Removing…' : 'Not you? Remove this moment'}</Text>
      </Pressable>
    }>
      <AppBar title={`${artist} live`} subtitle={place ?? show.date} />
      <View style={[s.player, photoUrl && ratio ? { width: '100%', aspectRatio: Math.min(ratio, 1.6) } : s.playerFixed]}>
        {item.kind === 'photo' && item.url ? <Image source={{ uri: item.url }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityLabel="You in the crowd"
            onLoad={(e) => { const src = (e.nativeEvent as { source?: { width?: number; height?: number } }).source; if (src?.width && src.height) setRatio(Math.max(0.8, src.width / src.height)); }} />
          : item.thumbUrl ? <Image source={{ uri: item.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="You in the crowd" /> : null}
        <View style={s.playerTop}>
          <Chip label={clipLabel(item)} />
          <Chip label="AI-matched" state="accent" />
        </View>
        {item.kind === 'video' && item.url ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Play" onPress={() => void Linking.openURL(item.url!)} style={s.play}><Icon name="play" /></Pressable>
        ) : <View />}
        <Text variant="micro" tone="subtle">{item.url ? '' : 'The file is being prepared. Try again in a minute.'}</Text>
      </View>
      <View style={s.row}>
        <Button label={item.kind === 'video' ? 'Share clip' : 'Share photo'} style={s.flex} disabled={!item.url} onPress={() => void Share.share({ message: `Me at ${artist} live: ${item.url}`, url: item.url ?? undefined })} />
        <Button label="Save" kind="secondary" style={s.flex} disabled={!item.url} onPress={() => void Linking.openURL(item.url!)} />
      </View>
      <Text variant="caption" tone="subtle">Links to your moments work for 15 minutes. Open the app again for a fresh one.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 12 },
  gap2: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  thumb: { borderRadius: 10, backgroundColor: colors.bgSurface2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.overlay },
  playerFixed: { height: 440 },
  player: { borderRadius: radius.cardLarge, backgroundColor: colors.bgSurface2, padding: 14, justifyContent: 'space-between', overflow: 'hidden' },
  playerTop: { flexDirection: 'row', justifyContent: 'space-between' },
  play: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.lightSurface, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
