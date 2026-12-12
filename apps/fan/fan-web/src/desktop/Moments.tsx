import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FootageItem } from '@contracts/footage';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { plural } from '@shared/format';
import { useSession } from '../lib/session';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Player } from './Player';
import { deskStyles as d, DesktopShell, Panel, useDeskWidth } from './Shell';

const KEY = ['footage', 'mine'] as const;
export const length = (i: FootageItem) => {
  if (i.kind !== 'video') return 'Photo';
  const sec = Math.max(1, Math.round(i.tEnd - i.tStart));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};
const keyOf = (i: FootageItem) => `${i.mediaId}-${i.tStart}`;

/**
 * Moments · desktop (76:1140): the player on the left, the library by show on the right. Song names and the time of
 * day are not in the API, so the caption is the show and date.
 */
export function MomentsDesktop() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { user } = useSession();
  const q = useQuery({ queryKey: KEY, queryFn: () => api.footage.mine() });
  const [sel, setSel] = useState<{ showId: string; key: string } | null>(null);
  const shows = q.data?.shows ?? [];
  const show = shows.find((x) => x.showId === sel?.showId) ?? shows[0];
  const item = show?.items.find((i) => keyOf(i) === sel?.key) ?? show?.items[0];
  const seen = useMutation({ mutationFn: (showId: string) => api.footage.markSeen(showId), onSuccess: () => void qc.invalidateQueries({ queryKey: KEY }) });
  useEffect(() => {
    if (show?.newCount && !seen.isPending) seen.mutate(show.showId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show?.showId, show?.newCount]);
  const hide = useMutation({
    mutationFn: (mediaId: string) => api.footage.hide(mediaId),
    onSuccess: () => {
      setSel(null);
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: qk.fan.home });
    },
  });
  const on = Boolean(q.data?.optIn && q.data.enrolled);
  const narrow = useDeskWidth() < 1000;
  const [artist, place] = (show?.label ?? '').split(' live at ');

  return (
    <DesktopShell nav="Moments" title="Moments" subtitle="Clips from shows you attended where you appear. Only you can see them.">
      {q.isPending ? <Skeleton rows={2} height={200} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <Panel tone="purple" style={s.banner}>
            <Icon name="d-shield-20" />
            <View style={s.flex}>
              <Text variant="smallStrong">{on ? 'Face matching is on' : 'Face matching is off'}</Text>
              <Text variant="caption" tone="muted">
                {on ? 'We only look for you in footage from shows you had a ticket for. You can turn it off and delete your face data at any time.'
                  : 'Add a photo of your face and we send you the photos and clips you appear in, from shows you had a ticket for.'}
                {!q.data.available ? ' The footage finder is being set up for this event.' : ''}
              </Text>
            </View>
            <Button label={on ? 'Manage' : user?.footageOptIn ? 'Add your photo' : 'Turn it on'} kind={on ? 'secondary' : 'primary'} style={s.bannerBtn}
              onPress={() => (on ? nav.navigate('Privacy') : nav.navigate('PhotoOptIn'))} />
          </Panel>
          {!on ? (
            <Panel><EmptyState title="Your moments appear here" body="Photos and clips you appear in, from shows you had a ticket for, within 24 hours after the show. Only you can see them." /></Panel>
          ) : !shows.length || !item || !show ? (
            <Panel><EmptyState title="No moments yet" body="Your moments arrive within 24 hours after a show you attend." /></Panel>
          ) : (
            <View style={[s.cols, narrow && s.colsStacked]}>
              <View style={[s.main, narrow && s.mainStacked]}>
                <View style={s.player}>
                  <Player kind={item.kind} url={item.url} poster={item.thumbUrl} start={item.tStart} end={item.tEnd} />
                  {!item.url ? <Text variant="small" tone="subtle" style={s.preparing}>The file is being prepared. Try again in a minute.</Text> : null}
                  <View style={s.badges} pointerEvents="none"><Chip label={length(item)} /><Chip label="AI-matched" state="accent" /></View>
                </View>
                <View style={d.between}>
                  <View style={s.flex}>
                    <Text variant="h3">{artist} live</Text>
                    <Text variant="small" tone="muted">{[place, show.date].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <View style={s.actions}>
                    <Action icon="d-download" label="Download" disabled={!item.url} onPress={() => download(item.url!)} />
                    <Action icon="d-share-16" label="Share" disabled={!item.url} onPress={() => void share(`Me at ${artist} live`, item.url!)} />
                    <Action icon="d-x" label={hide.isPending ? 'Removing…' : 'Not me'} disabled={hide.isPending} onPress={() => hide.mutate(item.mediaId)} />
                  </View>
                </View>
                <Text variant="caption" tone="subtle">Links to your moments work for 15 minutes. Reload the page for a fresh one.</Text>
              </View>
              <View style={[s.library, narrow && s.libraryStacked]}>
                {shows.map((sh) => {
                  const [a, p] = sh.label.split(' live at ');
                  return (
                    <View key={sh.showId} style={s.group}>
                      <View style={d.between}>
                        <Text variant="smallStrong" numberOfLines={1} style={s.flex}>{a}{p ? ` · ${p}` : ''}</Text>
                        <Text variant="caption" tone="muted">{sh.newCount ? `${sh.newCount} new · ` : ''}{plural(sh.items.length, 'moment')}</Text>
                      </View>
                      <View style={s.grid}>
                        {sh.items.map((i) => {
                          const active = sh.showId === show.showId && keyOf(i) === keyOf(item);
                          return (
                            <Pressable key={keyOf(i)} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${a}, ${length(i)}`}
                              onPress={() => setSel({ showId: sh.showId, key: keyOf(i) })} style={[s.thumb, active && s.thumbOn]}>
                              {i.thumbUrl ? <Image source={{ uri: i.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                              <View style={s.len}><Text variant="micro">{length(i)}</Text></View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </>
      )}
    </DesktopShell>
  );
}

function Action({ icon, label, onPress, disabled }: { icon: 'd-download' | 'd-share-16' | 'd-x'; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [s.action, hovered && s.actionHover, disabled && s.off]}>
      <Icon name={icon} /><Text variant="smallStrong">{label}</Text>
    </Pressable>
  );
}

function download(url: string) {
  if (Platform.OS !== 'web') return void Linking.openURL(url);
  const a = document.createElement('a');
  a.href = url;
  a.download = '';
  a.target = '_blank';
  a.rel = 'noopener';
  a.click();
}

async function share(message: string, url: string) {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
    await navigator.clipboard?.writeText(url);
    window.alert('Link copied. It works for 15 minutes.');
    return;
  }
  await Share.share({ message: `${message}: ${url}`, url }).catch(() => undefined);
}

const s = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  bannerBtn: { alignSelf: 'auto', paddingHorizontal: 24, height: 44 },
  cols: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  main: { flex: 1, gap: 14, minWidth: 0 },
  player: { aspectRatio: 16 / 9, borderRadius: 18, borderWidth: 1, borderColor: colors.purpleBorder, backgroundColor: colors.bgSurface2, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  preparing: { padding: 20 },
  badges: { position: 'absolute', top: 14, left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.bgSurface, borderWidth: 1, borderColor: colors.borderDefault },
  actionHover: { borderColor: colors.borderStrong },
  off: { opacity: 0.4 },
  library: { width: 280, gap: 20 },
  libraryStacked: { width: 'auto' },
  mainStacked: { flexGrow: 0, flexBasis: 'auto' },
  colsStacked: { flexDirection: 'column', alignItems: 'stretch' },
  group: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 136, height: 76, borderRadius: radius.input, backgroundColor: colors.purpleSurface, borderWidth: 1, borderColor: colors.purpleBorder, overflow: 'hidden' },
  thumbOn: { borderColor: colors.textPrimary, borderWidth: 2 },
  len: { position: 'absolute', right: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.bgBase },
});
