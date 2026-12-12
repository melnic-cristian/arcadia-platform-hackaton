import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanEvent } from '@contracts/fan';
import { colors } from '@ui/tokens';
import { api } from '../lib/api';
import { dayShort, initials, plural } from '@shared/format';
import { useSession } from '../lib/session';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Segmented } from '../ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { deskStyles as d, DesktopShell, Panel, TwoColumns } from './Shell';
import { artistPhoto, eventPhoto } from '@ui/photos';

const statusFor = (e: FanEvent): { label: string; state: 'accent' | 'default' } | null =>
  e.owned ? { label: plural(e.owned, 'ticket'), state: 'default' } : e.soldOut ? { label: 'Sold out', state: 'default' } : e.offer ? { label: e.offer.title, state: 'accent' }
    : e.presale ? { label: 'Presale', state: 'accent' } : e.sellingFast ? { label: 'Selling fast', state: 'default' } : e.following ? { label: 'You follow', state: 'default' } : { label: 'On sale', state: 'default' };

/** Calendar · desktop (74:926). "City alerts" is not in the API: the rail says how the city is used instead. */
export function CalendarDesktop() {
  const nav = useNavigation();
  const { user } = useSession();
  const [city, setCity] = useState<string | null>(null);
  const [scope, setScope] = useState<'upcoming' | 'mine'>('upcoming');
  const all = useQuery({ queryKey: qk.fan.events({ scope }), queryFn: () => api.fan.events({ scope }) });
  const tickets = useQuery({ queryKey: qk.fan.tickets('upcoming'), queryFn: () => api.fan.tickets('upcoming') });
  const artists = useQuery({ queryKey: qk.fan.artists, queryFn: api.fan.artists });
  const cities = all.data?.cities ?? [];
  const active = city && cities.includes(city) ? city : null;
  const months = useMemo(() => {
    const out: { label: string; items: FanEvent[] }[] = [];
    for (const e of (all.data?.events ?? []).filter((x) => !active || x.city === active)) {
      const m = out.find((x) => x.label === e.monthLong) ?? out[out.push({ label: e.monthLong, items: [] }) - 1];
      m.items.push(e);
    }
    return out;
  }, [all.data, active]);
  const followed = (artists.data ?? []).filter((a) => a.following);
  const openTicket = (e: FanEvent) => {
    const id = tickets.data?.find((g) => g.event.id === e.id)?.tickets[0]?.id;
    if (id) nav.navigate('Ticket', { id });
    else nav.navigate('Tabs', { screen: 'Tickets' });
  };

  return (
    <DesktopShell nav="Calendar" title="Calendar" subtitle="Every Arcadia Sound show, in one place">
      <View style={d.between}>
        <View style={s.chips}>
          <Chip label="All" state={active ? 'default' : 'selected'} onPress={() => setCity(null)} />
          {cities.map((c) => <Chip key={c} label={c} state={active === c ? 'selected' : 'default'} onPress={() => setCity(c)} />)}
        </View>
        <View style={s.seg}><Segmented value={scope} onChange={setScope} options={[{ value: 'upcoming', label: 'All upcoming' }, { value: 'mine', label: 'My tickets' }]} /></View>
      </View>
      <TwoColumns rail={
        <>
          <Panel>
            <Text variant="h3">Your city</Text>
            <Text variant="small" tone="muted">
              Home shows what is coming up in {user?.city ?? 'your city'}. Offers and presales for artists you follow arrive in your Inbox. Change the city at the top of the page.
            </Text>
            <Button label="Edit who you follow" kind="secondary" style={s.railBtn} onPress={() => nav.navigate('Following')} />
          </Panel>
          <Panel>
            <Text variant="h3">Artists you follow</Text>
            {artists.isPending ? <Skeleton rows={3} height={36} /> : !followed.length ? <Text variant="small" tone="muted">You do not follow anyone yet.</Text> : followed.map((a) => (
              <Pressable key={a.id} accessibilityRole="link" onPress={() => nav.navigate('Artist', { id: a.id })} style={s.artist}>
                <Tile label={initials(a.name)} round={36} image={artistPhoto(a.id)} />
                <View style={s.flex}>
                  <Text variant="smallStrong">{a.name}</Text>
                  <Text variant="caption" tone="muted">{a.nextShow ? `Next: ${dayShort(a.nextShow.startsAt)} · ${a.nextShow.city}` : 'No show announced'}</Text>
                </View>
              </Pressable>
            ))}
          </Panel>
        </>
      }>
        {all.isPending ? <Skeleton rows={4} height={72} /> : all.isError ? <ErrorState error={all.error} onRetry={() => all.refetch()} /> : !months.length ? (
          <Panel><EmptyState title={scope === 'mine' ? 'No tickets yet' : 'No shows here yet'} body={scope === 'mine' ? 'Shows you buy tickets for appear here.' : 'Try another city.'} /></Panel>
        ) : months.map((m) => (
          <View key={m.label} style={s.month}>
            <Text variant="h3">{m.label}</Text>
            {m.items.map((e) => {
              const st = statusFor(e);
              return (
                <Pressable key={e.id} accessibilityRole="link" accessibilityLabel={`${e.artist}, ${e.weekday} ${e.day} ${e.month}`} onPress={() => nav.navigate('Event', { id: e.id })}
                  style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [d.row, hovered && s.hover]}>
                  <View style={d.dateBox}>
                    <Text variant="micro" tone="muted">{e.weekday.toUpperCase()}</Text>
                    <Text variant="h3" tone="accent">{e.day}</Text>
                    <Text variant="micro" tone="muted">{e.month.toUpperCase()}</Text>
                  </View>
                  <Tile label={initials(e.artist)} style={d.photo} image={eventPhoto(e.id)} />
                  <View style={s.flex}>
                    <Text variant="bodyStrong" numberOfLines={1}>{e.title ? `${e.artist} · ${e.title}` : e.artist}</Text>
                    <Text variant="small" tone="muted" numberOfLines={1}>{e.venue}, {e.city} · {e.doors}</Text>
                  </View>
                  {st ? <Chip label={st.label} state={st.state} /> : null}
                  {e.owned ? <Button label="Open ticket" style={s.btn} onPress={() => openTicket(e)} />
                    : e.offer ? <Button label="See offer" style={s.btn} onPress={() => nav.navigate('Offer', { id: e.offer!.id })} />
                      : <Button label={e.soldOut ? 'Sold out' : 'Get tickets'} kind="secondary" disabled={e.soldOut} style={s.btn} onPress={() => nav.navigate('Event', { id: e.id })} />}
                </Pressable>
              );
            })}
          </View>
        ))}
      </TwoColumns>
    </DesktopShell>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flex: 1 },
  seg: { width: 260 },
  month: { gap: 12 },
  hover: { borderColor: colors.borderStrong },
  btn: { width: 136, height: 44, alignSelf: 'auto' },
  railBtn: { alignSelf: 'flex-start', paddingHorizontal: 20, height: 44 },
  artist: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
