import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dayLong, endsIn, initials, plural } from '@shared/format';
import type { RootParams } from '../navigation/types';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip, chipAlone } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { artistPhoto, eventPhoto } from '@ui/photos';

export function EventScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { id } = useRoute<RouteProp<RootParams, 'Event'>>().params;
  const q = useQuery({ queryKey: qk.fan.event(id), queryFn: () => api.fan.event(id) });
  const follow = useMutation({
    mutationFn: () => (q.data!.following ? api.fan.unfollow(q.data!.artistId) : api.fan.follow(q.data!.artistId)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.fan.event(id) });
      void qc.invalidateQueries({ queryKey: qk.fan.artists });
      void qc.invalidateQueries({ queryKey: qk.fan.home });
    },
  });

  if (q.isPending) return <Screen nav="Calendar"><Skeleton rows={1} height={44} /><Skeleton rows={1} height={200} /><Skeleton rows={3} height={24} /></Screen>;
  if (q.isError) return <Screen nav="Calendar"><AppBar title="Show" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const e = q.data;
  const cheapest = e.ticketTypes.filter((t) => !t.soldOut).sort((a, b) => a.priceLei - b.priceLei)[0];

  return (
    <Screen nav="Calendar" footer={<>
      <View style={s.price}>
        <Text variant="bodyStrong" style={s.flex}>{e.soldOut ? 'Sold out' : `From ${cheapest?.priceLabel ?? e.priceLabel}`}</Text>
        {e.sellingFast && !e.soldOut ? <Chip label="Selling fast" state="accent" /> : null}
        {e.presale ? <Chip label="Presale" state="accent" /> : null}
      </View>
      {e.owned ? <Button label={`You have ${plural(e.owned, 'ticket')} · Get more`} kind="secondary" onPress={() => nav.navigate('ChooseTickets', { eventId: e.id })} disabled={e.soldOut} /> : null}
      {!e.owned ? <Button label={e.soldOut ? 'Sold out' : 'Get tickets'} onPress={() => nav.navigate('ChooseTickets', { eventId: e.id })} disabled={e.soldOut} /> : null}
      <Button label={e.following ? `Following ${e.artist}` : `Follow ${e.artist}`} kind="secondary" onPress={() => follow.mutate()} loading={follow.isPending} />
    </>}>
      <AppBar title={e.artist} subtitle={`Live in ${e.city}`} />
      <Tile label={initials(e.artist)} height={eventPhoto(e.id) ? undefined : 200} style={[s.hero, eventPhoto(e.id) ? s.poster : null]} image={eventPhoto(e.id)} />
      {e.offer ? (
        <Card tone="purple" onPress={() => nav.navigate('Offer', { id: e.offer!.id })} style={s.offer} accessibilityLabel={`Offer: ${e.offer.title}`}>
          <Chip label={`Offer for you · ${endsIn(e.offer.endsAt)}`} state="accent" style={chipAlone} />
          <Text variant="bodyStrong">{e.offer.title}</Text>
          <Text variant="small" tone="muted">{e.offer.detail}</Text>
        </Card>
      ) : null}
      <View style={s.info}><Icon name="calendar" size={20} /><Text variant="body" style={s.flex}>{dayLong(e.startsAt)} · doors {e.doors}</Text></View>
      <View style={s.info}><Icon name="pin" size={20} /><Text variant="body" style={s.flex}>{e.venue}, {e.city}</Text></View>
      <Text variant="h3">About the show</Text>
      <Text variant="body" tone="muted">{e.about}</Text>
      <Card onPress={() => nav.navigate('Artist', { id: e.artistId })} style={s.artist} accessibilityLabel={`Open ${e.artist}`}>
        <Tile label={initials(e.artist)} round={40} image={artistPhoto(e.artistId)} />
        <Text variant="bodyStrong" style={s.flex}>{e.artist}</Text>
        <Icon name="chevron-muted" />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  poster: { aspectRatio: 16 / 9, height: undefined },
  flex: { flex: 1 },
  hero: { borderRadius: radius.cardLarge },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  offer: { gap: 8 },
  artist: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
});
