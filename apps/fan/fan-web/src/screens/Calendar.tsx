import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanEvent } from '@contracts/fan';
import { colors } from '@ui/tokens';
import { api } from '../lib/api';
import { plural } from '@shared/format';
import { useLayout } from '../lib/layout';
import { useSession } from '../lib/session';
import { useUnread } from '../lib/unread';
import { Chip } from '../ui/Chip';
import { CountBadge, Segmented } from '../ui/Controls';
import { EventRow } from '../ui/EventRow';
import { Icon } from '../ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

export const trailingFor = (e: FanEvent) => (e.owned ? plural(e.owned, 'ticket') : e.soldOut ? 'Sold out' : e.presale ? 'Presale' : e.offer ? 'Offer' : 'Tickets');
export const metaFor = (e: FanEvent, withCity = false) => [e.venue, withCity ? e.city : e.doors, e.following && !e.owned ? 'you follow' : null].filter(Boolean).join(' · ');

/** Calendar (12:303): city chips, All upcoming / My tickets, grouped by month. */
export function CalendarScreen() {
  const nav = useNavigation();
  const { user } = useSession();
  const unread = useUnread();
  const { isDesktop } = useLayout();
  const [city, setCity] = useState<string | null>(user?.city ?? null);
  const [scope, setScope] = useState<'upcoming' | 'mine'>('upcoming');
  const all = useQuery({ queryKey: qk.fan.events({ scope }), queryFn: () => api.fan.events({ scope }) });
  const cities = all.data?.cities ?? [];
  const active = city && cities.includes(city) ? city : null;
  const events = useMemo(() => (all.data?.events ?? []).filter((e) => !active || e.city === active), [all.data, active]);
  const months = useMemo(() => {
    const out: { label: string; items: FanEvent[] }[] = [];
    for (const e of events) {
      const m = out.find((x) => x.label === e.monthLong) ?? out[out.push({ label: e.monthLong, items: [] }) - 1];
      m.items.push(e);
    }
    return out;
  }, [events]);

  return (
    <Screen nav="Calendar" gap={18} onRefresh={() => void all.refetch()} refreshing={all.isRefetching}>
      <View style={s.header}>
        <Text variant="h1" style={s.flex}>Calendar</Text>
        {!isDesktop ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => nav.navigate('Inbox')} style={s.bell}>
            <Icon name="bell" /><CountBadge n={unread} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips}>
        <Chip label="All" state={active ? 'default' : 'selected'} onPress={() => setCity(null)} />
        {cities.map((c) => <Chip key={c} label={c} state={active === c ? 'selected' : 'default'} onPress={() => setCity(c)} />)}
      </ScrollView>
      <Segmented value={scope} onChange={setScope} options={[{ value: 'upcoming', label: 'All upcoming' }, { value: 'mine', label: 'My tickets' }]} />
      {all.isPending ? <Skeleton rows={4} /> : all.isError ? <ErrorState error={all.error} onRetry={() => all.refetch()} /> : !months.length ? (
        <EmptyState title={scope === 'mine' ? 'No tickets yet' : 'No shows here yet'} body={scope === 'mine' ? 'Shows you buy tickets for appear here.' : 'Try another city.'} />
      ) : months.map((m) => (
        <View key={m.label} style={s.month}>
          <Text variant="overline" tone="muted">{m.label}</Text>
          {m.items.map((e) => (
            <EventRow key={e.id} day={e.day} weekday={e.weekday} title={e.title ? `${e.artist}, ${e.title}` : e.artist} meta={metaFor(e, !active)}
              trailing={trailingFor(e)} mine={e.owned > 0} onPress={() => nav.navigate('Event', { id: e.id })} />
          ))}
        </View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  chipScroll: { flexGrow: 0 },
  chips: { gap: 8, alignItems: 'center' },
  month: { gap: 12 },
});
