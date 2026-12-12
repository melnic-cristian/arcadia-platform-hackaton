import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { artistCover, artistPhoto, releaseCover } from '@ui/photos';
import { radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dateMedium, initials, plural } from '@shared/format';
import type { RootParams } from '../navigation/types';
import { AppBar } from '../ui/AppBar';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { EventRow } from '../ui/EventRow';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { trailingFor } from './Calendar';

/** Artist profile (12:393). */
export function ArtistScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { id } = useRoute<RouteProp<RootParams, 'Artist'>>().params;
  const q = useQuery({ queryKey: qk.fan.artist(id), queryFn: () => api.fan.artist(id) });
  const follow = useMutation({
    mutationFn: () => (q.data!.following ? api.fan.unfollow(id) : api.fan.follow(id)),
    onSuccess: () => {
      for (const key of [qk.fan.artist(id), qk.fan.artists, qk.fan.home, ['fan', 'events'], ['fan', 'event']]) void qc.invalidateQueries({ queryKey: key });
    },
  });
  if (q.isPending) return <Screen nav="Calendar"><Skeleton rows={1} height={44} /><Skeleton rows={1} height={200} /><Skeleton rows={2} /></Screen>;
  if (q.isError) return <Screen nav="Calendar"><AppBar title="Artist" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const a = q.data;
  return (
    <Screen nav="Calendar" gap={18}>
      <AppBar title="Artist" />
      <Tile label={initials(a.name)} height={artistCover(a.id) ? undefined : 200} style={[s.hero, artistCover(a.id) ? s.wide : null]} image={artistCover(a.id)} />
      <View style={s.name}>
        {artistPhoto(a.id) != null ? <Tile label={initials(a.name)} round={56} image={artistPhoto(a.id)} /> : null}
        <View style={s.flex}>
          <Text variant="display">{a.name}</Text>
          <Text variant="small" tone="muted">{[a.genre, 'Arcadia Sound', a.followers ? plural(a.followers, 'follower') : null].filter(Boolean).join(' · ')}</Text>
        </View>
        <Chip label={a.following ? 'Following' : 'Follow'} state={a.following ? 'selected' : 'default'} onPress={() => follow.mutate()} />
      </View>
      {a.bio ? <Text variant="body" tone="muted">{a.bio}</Text> : null}
      <Text variant="h3">Upcoming shows</Text>
      {a.upcoming.length ? a.upcoming.map((e) => (
        <EventRow key={e.id} day={e.day} weekday={e.weekday} title={e.city} meta={e.venue} trailing={trailingFor(e)} mine={e.owned > 0} onPress={() => nav.navigate('Event', { id: e.id })} />
      )) : <Text variant="small" tone="muted">No shows announced yet. Follow to hear first.</Text>}
      {a.latestRelease ? (
        <>
          <Text variant="h3">Latest release</Text>
          <Card style={s.release}>
            <Tile label="Cover" style={s.cover} image={releaseCover(a.id)} />
            <View style={s.flex}>
              <Text variant="bodyStrong">{a.latestRelease.title}</Text>
              <Text variant="caption" tone="muted">{cap(a.latestRelease.kind)} · {dateMedium(a.latestRelease.releasedOn)}</Text>
            </View>
            <Icon name="music" />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const s = StyleSheet.create({
  wide: { aspectRatio: 2, height: undefined, maxHeight: 360 },
  flex: { flex: 1 },
  hero: { borderRadius: radius.cardLarge },
  name: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  release: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  cover: { width: 52, height: 52, borderRadius: 10 },
});
