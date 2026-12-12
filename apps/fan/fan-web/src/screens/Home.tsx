import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanEvent, FanHome } from '@contracts/fan';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { endsIn, greeting, initials, plural } from '@shared/format';
import { useLayout } from '../lib/layout';
import { useSession } from '../lib/session';
import { useUnread } from '../lib/unread';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip, chipAlone } from '../ui/Chip';
import { CityPicker } from '../ui/CityPicker';
import { CountBadge } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { eventPhoto } from '@ui/photos';

export function HomeScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { setUser } = useSession();
  const unread = useUnread();
  const { isDesktop } = useLayout();
  const home = useQuery({ queryKey: qk.fan.home, queryFn: api.fan.home });
  const cities = useQuery({ queryKey: qk.fan.events({}), queryFn: () => api.fan.events({}) });
  const tickets = useQuery({ queryKey: qk.fan.tickets('upcoming'), queryFn: () => api.fan.tickets('upcoming') });
  const setCity = useMutation({
    mutationFn: (city: string) => api.updateMe({ city }),
    onSuccess: (u) => {
      setUser(u);
      void qc.invalidateQueries({ queryKey: qk.fan.home });
    },
  });

  if (home.isPending) return <Screen nav="Home"><Skeleton rows={1} height={44} /><Skeleton rows={1} height={220} /><Skeleton rows={2} height={140} /></Screen>;
  if (home.isError) return <Screen nav="Home"><ErrorState error={home.error} onRetry={() => home.refetch()} /></Screen>;
  const h: FanHome = home.data;
  const next = h.nextShow;
  const firstTicket = next ? tickets.data?.find((g) => g.event.id === next.id)?.tickets[0]?.id : undefined;

  return (
    <Screen nav="Home" onRefresh={() => void Promise.all([home.refetch(), cities.refetch(), tickets.refetch()])} refreshing={home.isRefetching}>
      <View style={s.header}>
        <Tile label={initials(h.greetingName)} round={44} />
        <View style={s.flex}>
          <Text variant="small" tone="muted">{greeting()}</Text>
          <Text variant="h2" numberOfLines={1}>{h.greetingName}</Text>
        </View>
        <CityPicker city={h.city} cities={cities.data?.cities.length ? cities.data.cities : [h.city]} onChange={(c) => setCity.mutate(c)} />
        {!isDesktop ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Notifications${unread ? `, ${unread} unread` : ''}`} onPress={() => nav.navigate('Inbox')} style={s.bell}>
            <Icon name="bell" />
            <CountBadge n={unread} />
          </Pressable>
        ) : null}
      </View>

      <Text variant="overline" tone="muted">Your next show</Text>
      {next ? (
        <Card tone="highlight" style={s.next}>
          <View style={s.nextTop}>
            <View style={s.flex}>
              <Text variant="display" numberOfLines={2}>{next.artist}</Text>
              <Text variant="small" tone="muted">{next.venue} · {next.city}</Text>
            </View>
            <View style={s.dateBox}>
              <Text variant="micro" tone="muted">{next.weekday.toUpperCase()}</Text>
              <Text variant="h2" tone="accent">{next.day}</Text>
              <Text variant="micro" tone="muted">{next.month.toUpperCase()}</Text>
            </View>
          </View>
          <View style={s.chips}>
            {next.tickets ? <Chip label={plural(next.tickets, 'ticket')} /> : null}
            <Chip label={`Doors ${next.doors}`} />
            {next.addonsLabel ? <Chip label={next.addonsLabel} state="accent" /> : null}
          </View>
          {next.tickets ? (
            <Button label="Open ticket" onPress={() => (firstTicket ? nav.navigate('Ticket', { id: firstTicket }) : nav.navigate('Tabs', { screen: 'Tickets' }))} />
          ) : (
            <Button label="Get tickets" onPress={() => nav.navigate('Event', { id: next.id })} />
          )}
        </Card>
      ) : (
        <Card><EmptyState title="No shows yet" body="Follow artists or pick a show from the calendar." action={{ label: 'See the calendar', onPress: () => nav.navigate('Tabs', { screen: 'Calendar' }) }} /></Card>
      )}

      {h.offers.map((o) => (
        <Card key={o.id} tone="purple" onPress={() => nav.navigate('Offer', { id: o.id })} style={s.offer} accessibilityLabel={`Offer: ${o.title}`}>
          <Chip label={`${o.kind === 'early_access' ? 'Early access' : 'Offer for you'} · ${endsIn(o.endsAt)}`} state="accent" style={chipAlone} />
          <Text variant="h3">{o.title}</Text>
          <Text variant="small" tone="muted">{o.artist} · {o.city}</Text>
          <Text variant="small">{o.detail}</Text>
          <Button label="See offer" onPress={() => nav.navigate('Offer', { id: o.id })} />
        </Card>
      ))}

      <View style={s.sectionHead}>
        <Text variant="h3" style={s.flex}>Coming up in {h.city}</Text>
        <Pressable accessibilityRole="link" onPress={() => nav.navigate('Tabs', { screen: 'Calendar' })} hitSlop={8}><Text variant="smallStrong" tone="accent">See all</Text></Pressable>
      </View>
      {h.comingUp.length ? (
        <View style={s.grid}>{h.comingUp.map((e) => <EventCard key={e.id} event={e} wide={isDesktop} onPress={() => nav.navigate('Event', { id: e.id })} />)}</View>
      ) : <Text variant="small" tone="muted">No other shows coming up yet.</Text>}

      {h.moments ? (
        <Card tone="purple" onPress={() => nav.navigate('Tabs', { screen: 'Moments' })} style={s.moments} accessibilityLabel="Your moments">
          <Icon name="camera-24" />
          <View style={s.flex}>
            <Text variant="bodyStrong">We found you in {plural(h.moments.count, 'moment')}</Text>
            <Text variant="caption" tone="purple">From {h.moments.fromLabel}</Text>
          </View>
          <Icon name="chevron" />
        </Card>
      ) : null}
    </Screen>
  );
}

function EventCard({ event, onPress, wide }: { event: FanEvent; onPress: () => void; wide: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${event.artist}, ${event.weekday} ${event.day} ${event.month}`} onPress={onPress} style={[s.eventCard, wide && s.eventWide]}>
      <Tile label={initials(event.artist)} height={104} image={eventPhoto(event.id)} />
      <Text variant="bodyStrong" numberOfLines={1}>{event.artist}</Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>{event.weekday} {event.day} {event.month} · {event.venue}</Text>
      {event.sellingFast ? <Chip label="Selling fast" state="accent" style={chipAlone} /> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  next: { gap: 14, padding: 18, borderRadius: radius.cardLarge },
  nextTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateBox: { backgroundColor: colors.bgBase, borderRadius: radius.input, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  offer: { gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  eventCard: { flexBasis: '47%', flexGrow: 1, gap: 6 },
  eventWide: { flexBasis: '30%' },
  moments: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18 },
});
