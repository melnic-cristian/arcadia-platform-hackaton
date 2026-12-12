import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, useApi, useToast } from '../lib/api';
import type { Nav, RootParamList } from '../nav';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Shell';
import { colors } from '../ui/tokens';
import { Button, Card, CheckRow, Field, Pill, Row, T } from '../ui/ui';

type TT = { label: string; capacity: string; price: string };
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s: string) => /^\d{2}:\d{2}$/.test(s);

/** Add event (no frame): artist, title, venue, city, date, doors, set time, capacity, ticket types, On sale / Draft. */
export function AddEventScreen() {
  const params = useRoute<RouteProp<RootParamList, 'AddEvent'>>().params;
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigation<Nav>();
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const today = opts.data?.now.slice(0, 10) ?? '';
  const [artistId, setArtistId] = useState(params?.artistId ?? '');
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [city, setCity] = useState('');
  const [date, setDate] = useState('');
  const [doors, setDoors] = useState('20:00');
  const [setTime, setSetTime] = useState('21:00');
  const [capacity, setCapacity] = useState('');
  const [types, setTypes] = useState<TT[]>([{ label: 'General admission', capacity: '', price: '' }]);
  const [onSale, setOnSale] = useState(true);
  const [notify, setNotify] = useState(true);
  const total = useMemo(() => types.reduce((s, t) => s + (Number(t.capacity) || 0), 0), [types]);
  const problem = !artistId ? 'Choose an artist.' : !venue.trim() || !city.trim() ? 'Add the venue and city.' : !isDate(date) ? 'Date as YYYY-MM-DD.' : today && date < today ? 'The date is in the past.'
    : !isTime(doors) ? 'Doors as HH:MM.' : !(Number(capacity) > 0) ? 'Add the capacity.' : types.some((t) => !t.label.trim() || !(Number(t.capacity) > 0) || t.price === '') ? 'Every ticket type needs a name, capacity and price.'
      : total > Number(capacity) ? `Ticket types add up to ${total}, more than the capacity.` : null;
  const save = useMutation({
    mutationFn: () => api.m.createEvent({
      artistId, title: title.trim(), venue: venue.trim(), city: city.trim(), date, doors, setTime, capacity: Number(capacity),
      ticketTypes: types.map((t) => ({ label: t.label.trim(), capacity: Number(t.capacity), priceLei: Math.round(Number(t.price)) })), saleStatus: onSale ? 'on_sale' : 'draft', notifyFollowers: onSale && notify,
    }),
    onSuccess: (r) => { void qc.invalidateQueries({ queryKey: qk.management.all }); toast(onSale ? 'Show added and on sale in the Fan app.' : 'Show saved as a draft.'); if (r.eventId) nav.replace('Event', { id: r.eventId }); else nav.goBack(); },
    onError: (e) => toast(errorText(e)),
  });
  const setType = (i: number, p: Partial<TT>) => setTypes((ts) => ts.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const digits = (v: string) => v.replace(/\D/g, '');
  return (
    <Screen back title="Add event" sub="It appears in the Fan app calendar when it goes on sale">
      <Card>
        <T v="caption">Artist</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{opts.data?.artists.map((a) => <Pill key={a.id} label={a.name} on={artistId === a.id} onPress={() => setArtistId(a.id)} />)}</View>
        <Field label="Title (optional)" value={title} onChangeText={setTitle} maxLength={120} placeholder="Spring show" />
        <Row style={{ alignItems: 'flex-start' }}><Field label="Venue" value={venue} onChangeText={setVenue} maxLength={120} /><Field label="City" value={city} onChangeText={setCity} maxLength={80} /></Row>
        <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder={today || '2027-04-11'} maxLength={10} />
        <Row style={{ alignItems: 'flex-start' }}><Field label="Doors" value={doors} onChangeText={setDoors} maxLength={5} /><Field label="Set time" value={setTime} onChangeText={setSetTime} maxLength={24} /></Row>
        <Field label="Capacity" numeric value={capacity} onChangeText={(v) => setCapacity(digits(v))} placeholder="2400" />
      </Card>
      <Card>
        <T v="h3">Ticket types</T>
        {types.map((t, i) => (
          <View key={i} style={{ gap: 8, paddingBottom: 8, borderBottomWidth: i < types.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
            <Row><View style={{ flex: 1 }}><Field label="Name" value={t.label} onChangeText={(v) => setType(i, { label: v })} maxLength={80} /></View>{types.length > 1 ? <Pressable accessibilityLabel="Remove ticket type" onPress={() => setTypes((ts) => ts.filter((_, j) => j !== i))} hitSlop={8} style={{ marginTop: 18 }}><Icon name="trash" size={18} color={colors.muted} /></Pressable> : null}</Row>
            <Row style={{ alignItems: 'flex-start' }}><Field label="Capacity" numeric value={t.capacity} onChangeText={(v) => setType(i, { capacity: digits(v) })} /><Field label="Price (lei)" numeric value={t.price} onChangeText={(v) => setType(i, { price: digits(v) })} /></Row>
          </View>
        ))}
        {types.length < 6 ? <Button small tone="ghost" icon="plus" label="Add ticket type" onPress={() => setTypes((ts) => [...ts, { label: '', capacity: '', price: '' }])} /> : null}
        <T v="micro">{total} of {Number(capacity) || 0} places in ticket types.</T>
      </Card>
      <Card>
        <Row><Pill label="On sale" on={onSale} onPress={() => setOnSale(true)} /><Pill label="Draft" on={!onSale} onPress={() => setOnSale(false)} /></Row>
        {onSale ? <CheckRow on={notify} onChange={setNotify} label="Tell followers in the Fan app" /> : <T v="micro">Drafts are not in the Fan app until they go on sale.</T>}
      </Card>
      {problem ? <T v="caption" color={colors.warning}>{problem}</T> : null}
      <Button label={onSale ? 'Put on sale' : 'Save draft'} disabled={!!problem} loading={save.isPending} onPress={() => save.mutate()} />
    </Screen>
  );
}
