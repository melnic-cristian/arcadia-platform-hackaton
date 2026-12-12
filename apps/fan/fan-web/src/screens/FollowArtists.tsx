import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanArtist } from '@contracts/fan';
import { api } from '../lib/api';
import { initials, plural } from '@shared/format';
import { useSession } from '../lib/session';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { artistPhoto } from '@ui/photos';

/** Sign-up step 2 (and Profile → Following): the label's artists with a Fan app page. */
export function FollowArtistsScreen() {
  const nav = useNavigation();
  const { onboarding } = useSession();
  const artists = useQuery({ queryKey: qk.fan.artists, queryFn: api.fan.artists });
  const following = artists.data?.filter((a) => a.following).length ?? 0;
  return (
    <Screen auth={onboarding} split={onboarding} nav={onboarding ? undefined : 'Profile'} footer={onboarding ? <>
      <Button label={following ? 'Continue' : 'Skip for now'} kind={following ? 'primary' : 'ghost'} onPress={() => nav.navigate('PhotoOptIn', { onboarding: true })} />
    </> : undefined}>
      <AppBar noBack={onboarding} title={onboarding ? 'Follow artists' : 'Following'} subtitle={onboarding ? 'Step 2 of 3 · optional' : plural(following, 'artist')} />
      <Text variant="body" tone="muted">Follow the artists you like: their offers and new shows reach your inbox first.</Text>
      {artists.isPending ? <Skeleton rows={4} height={72} /> : artists.isError ? <ErrorState error={artists.error} onRetry={() => artists.refetch()} /> : (
        <View style={s.list}>{artists.data.map((a) => <ArtistRow key={a.id} artist={a} onOpen={onboarding ? undefined : () => nav.navigate('Artist', { id: a.id })} />)}</View>
      )}
    </Screen>
  );
}

export function ArtistRow({ artist, onOpen }: { artist: FanArtist; onOpen?: () => void }) {
  const qc = useQueryClient();
  const follow = useMutation({
    mutationFn: () => (artist.following ? api.fan.unfollow(artist.id) : api.fan.follow(artist.id)),
    onSuccess: (a) => {
      qc.setQueryData<FanArtist[]>(qk.fan.artists, (list) => list?.map((x) => (x.id === a.id ? a : x)));
      void qc.invalidateQueries({ queryKey: qk.fan.artist(a.id) });
      void qc.invalidateQueries({ queryKey: qk.fan.home });
      void qc.invalidateQueries({ queryKey: ['fan', 'events'] });
    },
  });
  return (
    <Card onPress={onOpen} style={s.row} accessibilityLabel={artist.name}>
      <Tile label={initials(artist.name)} round={48} image={artistPhoto(artist.id)} />
      <View style={s.info}>
        <Text variant="bodyStrong" numberOfLines={1}>{artist.name}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{[artist.genre, artist.nextShow ? `Next: ${artist.nextShow.city}` : null].filter(Boolean).join(' · ')}</Text>
      </View>
      <Chip label={artist.following ? 'Following' : 'Follow'} accessibilityLabel={`${artist.following ? 'Unfollow' : 'Follow'} ${artist.name}`} state={artist.following ? 'selected' : 'default'} onPress={() => follow.mutate()} />
    </Card>
  );
}

const s = StyleSheet.create({
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  info: { flex: 1, gap: 2 },
});
