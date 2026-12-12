import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanEvent } from '@contracts/fan';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { ago, dayShort, greeting, initials, plural } from '@shared/format';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { ProgressBar } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { deskStyles as d, DesktopShell, Panel, TwoColumns } from './Shell';
import { eventPhoto } from '@ui/photos';

const NEXT_AT: Record<string, number> = { Silver: 200, Gold: 500 };

/** Home · desktop (72:705). */
export function HomeDesktop() {
  const nav = useNavigation();
  const home = useQuery({ queryKey: qk.fan.home, queryFn: api.fan.home });
  const tickets = useQuery({ queryKey: qk.fan.tickets('upcoming'), queryFn: () => api.fan.tickets('upcoming') });
  const events = useQuery({ queryKey: qk.fan.events({}), queryFn: () => api.fan.events({}) });
  const loyalty = useQuery({ queryKey: qk.fan.loyalty, queryFn: api.fan.loyalty });
  const inbox = useQuery({ queryKey: qk.fan.inbox, queryFn: api.fan.inbox });

  if (home.isPending) return <DesktopShell nav="Home" title=" "><Skeleton rows={3} height={180} /></DesktopShell>;
  if (home.isError) return <DesktopShell nav="Home" title="Home"><ErrorState error={home.error} onRetry={() => home.refetch()} /></DesktopShell>;
  const h = home.data;
  const next = h.nextShow;
  const firstTicket = next ? tickets.data?.find((g) => g.event.id === next.id)?.tickets[0]?.id : undefined;
  const l = loyalty.data;
  const goal = l?.nextTier ? NEXT_AT[l.nextTier] : null;

  return (
    <DesktopShell nav="Home" eyebrow={greeting()} title={h.greetingName}>
      <TwoColumns rail={
        <>
          {h.moments ? (
            <Pressable accessibilityRole="link" onPress={() => nav.navigate('Tabs', { screen: 'Moments' })} style={[s.banner]}>
              <Icon name="d-camera" />
              <View style={s.flex}>
                <Text variant="bodyStrong">We found you in {plural(h.moments.count, 'moment')}</Text>
                <Text variant="small" tone="muted">From {h.moments.fromLabel}</Text>
              </View>
              <Icon name="d-right" />
            </Pressable>
          ) : (
            <Pressable accessibilityRole="link" onPress={() => nav.navigate('Tabs', { screen: 'Moments' })} style={s.banner}>
              <Icon name="d-camera" />
              <View style={s.flex}>
                <Text variant="bodyStrong">Find yourself in every show</Text>
                <Text variant="small" tone="muted">Turn on moments to get your photos and clips</Text>
              </View>
              <Icon name="d-right" />
            </Pressable>
          )}
          <Panel>
            <View style={d.between}>
              <Text variant="h3">{l ? `${l.tier} fan` : `${h.tier} fan`}</Text>
              <Chip label={`${l?.points ?? h.points} points`} state="accent" />
            </View>
            <ProgressBar value={l ? (goal ? (l.points / goal) * 100 : 100) : 0} />
            <Text variant="small" tone="muted">{l?.nextTier && l.toNext != null ? `${l.toNext} points to ${l.nextTier}` : 'Top tier'}</Text>
          </Panel>
          <Panel style={s.gap4}>
            <View style={d.between}>
              <Text variant="h3">Notifications</Text>
              <Pressable accessibilityRole="link" onPress={() => nav.navigate('Inbox')}><Text variant="smallStrong" tone="accent">See all</Text></Pressable>
            </View>
            {inbox.data?.items.length ? inbox.data.items.slice(0, 3).map((i) => (
              <Pressable key={i.id} accessibilityRole="link" onPress={() => nav.navigate('Inbox')} style={s.note}>
                <View style={[s.dot, { backgroundColor: i.readAt ? colors.borderStrong : colors.accent }]} />
                <View style={s.flex}>
                  <Text variant="smallStrong" numberOfLines={2}>{i.title}</Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>{i.body}</Text>
                </View>
                <Text variant="caption" tone="subtle">{ago(i.createdAt)}</Text>
              </Pressable>
            )) : <Text variant="small" tone="muted">Nothing new yet.</Text>}
          </Panel>
        </>
      }>
        <Text variant="smallStrong" tone="muted">Your next show</Text>
        {next ? (
          <View style={s.next}>
            <Tile label={initials(next.artist)} style={s.nextPhoto} image={eventPhoto(next.id)} />
            <View style={[s.flex, s.gap16]}>
              <View style={s.titleRow}>
                <View style={d.dateBox}>
                  <Text variant="micro" tone="muted">{next.weekday.toUpperCase()}</Text>
                  <Text variant="h2" tone="accent">{next.day}</Text>
                  <Text variant="micro" tone="muted">{next.month.toUpperCase()}</Text>
                </View>
                <View style={s.flex}>
                  <Text variant="h2" numberOfLines={1}>{next.artist}</Text>
                  <Text variant="small" tone="muted" numberOfLines={1}>{[next.title, `${next.venue}, ${next.city}`].filter(Boolean).join(' · ')}</Text>
                </View>
              </View>
              <View style={s.chips}>
                {next.tickets ? <Chip label={plural(next.tickets, 'ticket')} state="default" /> : null}
                <Chip label={`Doors ${next.doors}`} state="default" />
                {next.addonsLabel ? <Chip label={next.addonsLabel} /> : null}
              </View>
              <View style={s.actions}>
                {next.tickets ? (
                  <Button label="Open ticket" style={s.w180} onPress={() => (firstTicket ? nav.navigate('Ticket', { id: firstTicket }) : nav.navigate('Tabs', { screen: 'Tickets' }))} />
                ) : (
                  <Button label="Get tickets" style={s.w180} onPress={() => nav.navigate('Event', { id: next.id })} />
                )}
                <Button label="Show details" kind="secondary" style={s.w160} onPress={() => nav.navigate('Event', { id: next.id })} />
              </View>
            </View>
          </View>
        ) : (
          <Panel><EmptyState title="No shows yet" body="Follow artists or pick a show from the calendar." action={{ label: 'See the calendar', onPress: () => nav.navigate('Tabs', { screen: 'Calendar' }) }} /></Panel>
        )}
        {h.offers.map((o) => {
          const ev = events.data?.events.find((e) => e.id === o.eventId);
          return (
            <View key={o.id} style={s.offer}>
              <View style={s.offerIcon}><Icon name="d-gift" /></View>
              <View style={[s.flex, s.gap4]}>
                <Text variant="overline" tone="accent">Offer for you · ends {dayShort(o.endsAt)}</Text>
                <Text variant="h3">{o.title}</Text>
                <Text variant="small" tone="muted">{o.detail}{ev ? ` ${ev.weekday} ${ev.day} ${ev.month}, ${ev.venue}.` : ''}</Text>
              </View>
              <View style={s.offerRight}>
                {ev ? <Text variant="bodyStrong">From {ev.priceLabel}</Text> : null}
                <Button label="Claim offer" style={s.w150} onPress={() => nav.navigate('Offer', { id: o.id })} />
              </View>
            </View>
          );
        })}
        <View style={d.between}>
          <Text variant="h3">Coming up in {h.city}</Text>
          <Pressable accessibilityRole="link" onPress={() => nav.navigate('Tabs', { screen: 'Calendar' })}><Text variant="smallStrong" tone="accent">See all</Text></Pressable>
        </View>
        {h.comingUp.length ? (
          <View style={s.cards}>{h.comingUp.slice(0, 3).map((e) => <EventCard key={e.id} e={e} onPress={() => nav.navigate('Event', { id: e.id })} />)}</View>
        ) : <Text variant="small" tone="muted">No other shows coming up yet.</Text>}
      </TwoColumns>
    </DesktopShell>
  );
}

function EventCard({ e, onPress }: { e: FanEvent; onPress: () => void }) {
  const chip = e.following ? { label: 'You follow', state: 'tag' as const } : e.presale ? { label: 'Presale', state: 'accent' as const }
    : e.sellingFast ? { label: 'Selling fast', state: 'accent' as const } : e.title ? { label: e.title, state: 'default' as const } : null;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${e.artist}, ${e.weekday} ${e.day} ${e.month}`} onPress={onPress}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [s.card, hovered && s.cardHover]}>
      <Tile label={initials(e.artist)} height={140} style={s.cardPhoto} image={eventPhoto(e.id)} />
      <View style={d.between}>
        <Text variant="bodyStrong" numberOfLines={1} style={s.flexShrink}>{e.artist}</Text>
        {chip ? <Chip label={chip.label} state={chip.state} /> : null}
      </View>
      <Text variant="small" tone="muted" numberOfLines={1}>{e.weekday} {e.day} {e.month} · {e.venue}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  gap4: { gap: 4 },
  gap16: { gap: 16 },
  next: { flexDirection: 'row', gap: 24, padding: 20, borderRadius: radius.cardLarge, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.bgSurface },
  nextPhoto: { width: '38%', maxWidth: 300, aspectRatio: 300 / 196, borderRadius: radius.card },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', gap: 12 },
  w180: { flex: 1, maxWidth: 180, alignSelf: 'auto' },
  w160: { flex: 1, maxWidth: 160, alignSelf: 'auto' },
  w150: { width: 150, alignSelf: 'auto' },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 20, paddingVertical: 18, borderRadius: radius.cardLarge, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  offerIcon: { width: 48, height: 48, borderRadius: radius.button, backgroundColor: colors.bgBase, alignItems: 'center', justifyContent: 'center' },
  offerRight: { alignItems: 'flex-end', gap: 8 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  card: { flex: 1, flexBasis: 200, gap: 10, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.borderDefault, backgroundColor: colors.bgSurface, minWidth: 0 },
  cardHover: { borderColor: colors.borderStrong },
  cardPhoto: { borderRadius: radius.input },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.purpleBorder, backgroundColor: colors.purpleSurface },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
});
