import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dayShort, plural } from '@shared/format';
import type { RootParams } from '../navigation/types';
import { AppBar } from '../ui/AppBar';
import { Card } from '../ui/Card';
import { Segmented } from '../ui/Controls';
import { EventRow } from '../ui/EventRow';
import { Icon } from '../ui/Icon';
import { QR } from '../ui/QR';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { Button } from '../ui/Button';

/** My tickets (11:186). */
export function TicketsScreen() {
  const nav = useNavigation();
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const q = useQuery({ queryKey: qk.fan.tickets(scope), queryFn: () => api.fan.tickets(scope) });
  return (
    <Screen nav="Tickets" onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <Text variant="h1">Tickets</Text>
      <Segmented value={scope} onChange={setScope} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />
      {q.isPending ? <Skeleton rows={3} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data.length ? (
        <EmptyState title={scope === 'upcoming' ? 'No upcoming tickets' : 'No past tickets'} body={scope === 'upcoming' ? 'Tickets you buy or claim appear here.' : undefined}
          action={scope === 'upcoming' ? { label: 'Find a show', onPress: () => nav.navigate('Tabs', { screen: 'Calendar' }) } : undefined} />
      ) : q.data.map((g, i) => (
        <EventRow key={g.event.id} day={g.event.day} weekday={g.event.weekday} title={g.event.artist} meta={`${g.event.venue} · ${plural(g.tickets.length, 'ticket')}`}
          trailing={scope === 'upcoming' ? 'Open' : null} mine={scope === 'upcoming' && i === 0} onPress={() => g.tickets[0] && nav.navigate('Ticket', { id: g.tickets[0].id })} />
      ))}
    </Screen>
  );
}

/** Ticket QR (11:255). Swipe between a show's tickets with the "Ticket n of m" buttons. */
export function TicketScreen() {
  const nav = useNavigation();
  const { id } = useRoute<RouteProp<RootParams, 'Ticket'>>().params;
  const q = useQuery({ queryKey: qk.fan.ticket(id), queryFn: () => api.fan.ticket(id) });
  const group = useQuery({ queryKey: qk.fan.tickets('upcoming'), queryFn: () => api.fan.tickets('upcoming'), enabled: Boolean(q.data) });
  if (q.isPending) return <Screen nav="Tickets"><Skeleton rows={1} height={44} /><Skeleton rows={1} height={320} /></Screen>;
  if (q.isError) return <Screen nav="Tickets"><AppBar title="Ticket" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const t = q.data;
  const siblings = group.data?.find((g) => g.event.id === t.event.id)?.tickets ?? [];
  const idx = siblings.findIndex((x) => x.id === t.id);
  return (
    <Screen nav="Tickets">
      <AppBar title={t.event.artist} subtitle={`${dayShort(t.event.startsAt)} · ${t.event.venue}`} />
      <View style={s.ticket}>
        <View style={s.ticketHead}>
          <Text variant="smallStrong" tone="onAccent" style={s.flex}>{t.label}</Text>
          <Text variant="small" tone="onLightMuted">{t.position}</Text>
        </View>
        {t.status === 'valid' ? <QR value={t.qr} size={200} /> : <Text variant="h3" tone="onAccent">{t.status === 'used' ? 'Used' : 'Transferred'}</Text>}
        <Text variant="caption" tone="onLightMuted" align="center">Show this at the entrance. Turn your brightness up.</Text>
        <Text variant="micro" tone="onLightMuted" align="center">{t.holder}</Text>
      </View>
      {siblings.length > 1 ? (
        <View style={s.pager}>
          <Button label="Previous" kind="secondary" style={s.flex} disabled={idx <= 0} onPress={() => nav.setParams({ id: siblings[idx - 1].id })} />
          <Button label="Next" kind="secondary" style={s.flex} disabled={idx < 0 || idx >= siblings.length - 1} onPress={() => nav.setParams({ id: siblings[idx + 1].id })} />
        </View>
      ) : null}
      <Card style={s.extras}>
        <View style={s.flex}>
          <Text variant="bodyStrong">Extras on this ticket</Text>
          <Text variant="caption" tone="muted">{t.extras.length ? t.extras.join(' · ') : 'No extras'}</Text>
        </View>
      </Card>
      <Card onPress={() => nav.navigate('Event', { id: t.event.id })} style={s.extras} accessibilityLabel="Show details">
        <View style={s.flex}>
          <Text variant="bodyStrong">Show details</Text>
          <Text variant="caption" tone="muted">Doors {t.event.doors} · {t.event.venue}, {t.event.city}</Text>
        </View>
        <Icon name="chevron-muted" />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  ticket: { backgroundColor: colors.lightSurface, borderRadius: radius.cardLarge, padding: 18, gap: 12, alignItems: 'center' },
  ticketHead: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' },
  pager: { flexDirection: 'row', gap: 10 },
  extras: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
