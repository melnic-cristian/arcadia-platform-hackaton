import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanTicketGroup } from '@contracts/fan';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dayShort, plural } from '@shared/format';
import { Chip } from '../ui/Chip';
import { Segmented } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { QR } from '../ui/QR';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { deskStyles as d, DesktopShell, Panel, TwoColumns } from './Shell';

/**
 * Tickets · desktop (75:867): the shows on the left, the chosen ticket's QR on the right. Also serves the Ticket route
 * (`/tickets/:id`) on desktop, with that ticket open. Transfer, resell and phone wallet are not in the API, so not shown.
 */
export function TicketsDesktop() {
  const nav = useNavigation();
  const routeId = (useRoute().params as { id?: string } | undefined)?.id;
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [ticketId, setTicketId] = useState<string | undefined>(routeId);
  const q = useQuery({ queryKey: qk.fan.tickets(scope), queryFn: () => api.fan.tickets(scope) });
  useEffect(() => setTicketId(routeId), [routeId]);
  const groups = q.data ?? [];
  const current = groups.find((g) => g.tickets.some((t) => t.id === ticketId)) ?? groups[0];
  const shownId = current?.tickets.some((t) => t.id === ticketId) ? ticketId : current?.tickets[0]?.id;

  return (
    <DesktopShell nav="Tickets" title="Tickets" subtitle="Your wallet for every Arcadia Sound show">
      <View style={s.seg}>
        <Segmented value={scope} onChange={(v) => { setScope(v); setTicketId(undefined); }} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />
      </View>
      {q.isPending ? <Skeleton rows={3} height={72} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !groups.length ? (
        <Panel>
          <EmptyState title={scope === 'upcoming' ? 'No upcoming tickets' : 'No past tickets'} body={scope === 'upcoming' ? 'Tickets you buy or claim appear here.' : undefined}
            action={scope === 'upcoming' ? { label: 'Find a show', onPress: () => nav.navigate('Tabs', { screen: 'Calendar' }) } : undefined} />
        </Panel>
      ) : (
        <TwoColumns railWidth={300 + 40} rail={shownId ? <TicketPanel id={shownId} group={current!} onPick={setTicketId} /> : null}>
          {groups.map((g) => {
            const on = g === current;
            const extras = [...new Set(g.tickets.flatMap((t) => t.extras))];
            return (
              <Pressable key={g.event.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${g.event.artist}, ${g.event.weekday} ${g.event.day} ${g.event.month}`}
                onPress={() => setTicketId(g.tickets[0]?.id)} style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [d.row, on && d.rowOn, hovered && !on && s.hover]}>
                <View style={d.dateBox}>
                  <Text variant="micro" tone="muted">{g.event.weekday.toUpperCase()}</Text>
                  <Text variant="h3" tone="accent">{g.event.day}</Text>
                  <Text variant="micro" tone="muted">{g.event.month.toUpperCase()}</Text>
                </View>
                <View style={s.flex}>
                  <Text variant="bodyStrong" numberOfLines={1}>{g.event.artist}</Text>
                  <Text variant="small" tone="muted" numberOfLines={1}>{[g.event.venue, plural(g.tickets.length, 'ticket'), ...extras].join(' · ')}</Text>
                </View>
                <Chip label={scope === 'upcoming' ? 'Open' : 'Past'} state="default" />
                <Icon name="d-right" />
              </Pressable>
            );
          })}
        </TwoColumns>
      )}
    </DesktopShell>
  );
}

function TicketPanel({ id, group, onPick }: { id: string; group: FanTicketGroup; onPick: (id: string) => void }) {
  const nav = useNavigation();
  const q = useQuery({ queryKey: qk.fan.ticket(id), queryFn: () => api.fan.ticket(id) });
  const idx = group.tickets.findIndex((t) => t.id === id);
  const prev = group.tickets[idx - 1];
  const next = group.tickets[idx + 1];
  const e = group.event;
  return (
    <Panel style={s.panel}>
      <View style={s.center}>
        <Text variant="h2" align="center">{e.artist}</Text>
        <Text variant="small" tone="muted" align="center">{dayShort(e.startsAt)} · {e.venue} · doors {e.doors}</Text>
      </View>
      <View style={s.pager}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous ticket" disabled={!prev} onPress={() => prev && onPick(prev.id)} style={!prev && s.off}><Icon name="d-chev-left" /></Pressable>
        <Text variant="smallStrong">{q.data ? `${q.data.label} · ${q.data.position}` : group.tickets[idx]?.label ?? ''}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next ticket" disabled={!next} onPress={() => next && onPick(next.id)} style={!next && s.off}><Icon name="d-chev-right" /></Pressable>
      </View>
      <View style={s.qr}>
        {q.isPending ? <Skeleton rows={1} height={196} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.status === 'valid'
          ? <QR value={q.data.qr} size={180} />
          : <Text variant="h3" tone="onAccent">{q.data.status === 'used' ? 'Used' : 'Transferred'}</Text>}
      </View>
      <Text variant="caption" tone="muted" align="center">Show this at the entrance. Turn your brightness up.</Text>
      {q.data ? <Text variant="micro" tone="subtle" align="center">{q.data.holder}</Text> : null}
      <Text variant="smallStrong" tone="muted">Extras on this ticket</Text>
      <View style={s.chips}>
        {q.data?.extras.length ? q.data.extras.map((x) => <Chip key={x} label={x} state="default" />) : <Text variant="small" tone="muted">No extras</Text>}
      </View>
      <Pressable accessibilityRole="link" onPress={() => nav.navigate('Event', { id: e.id })} style={d.between}>
        <Text variant="smallStrong">Show details</Text>
        <Icon name="d-right" />
      </Pressable>
    </Panel>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  seg: { width: 240 },
  hover: { borderColor: colors.borderStrong },
  panel: { gap: 14, padding: 20 },
  center: { gap: 4 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  off: { opacity: 0.3 },
  qr: { alignSelf: 'center', width: 196, height: 196, borderRadius: radius.card, backgroundColor: colors.lightSurface, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
