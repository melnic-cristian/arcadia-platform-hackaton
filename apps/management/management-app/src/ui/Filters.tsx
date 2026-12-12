import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi } from '../lib/api';
import { PERIODS, periodLabel, useFilters, type Period } from '../lib/filters';
import { dayMonth } from '../lib/format';
import { Icon } from './icons';
import { colors, fonts } from './tokens';
import { Button, Check, Chip, Row, Sheet, T } from './ui';

type Panel = 'period' | 'artist' | 'event' | null;

/** Filters button + chips (15:2938) and the filter sheet with one list per filter (15:3190 / 15:3330). */
export function FilterBar({ events: withEvents = true, defaultPeriod = 'month' }: { events?: boolean; defaultPeriod?: Period }) {
  const api = useApi();
  const flt = useFilters(defaultPeriod);
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const names = flt.artists.map((id) => opts.data?.artists.find((a) => a.id === id)?.name).filter(Boolean) as string[];
  const artistChip = !names.length ? 'All artists' : names.length <= 2 ? names.join(', ') : `${names.length} artists`;
  const eventChip = !flt.events.length ? 'All events' : `${flt.events.length} ${flt.events.length === 1 ? 'event' : 'events'}`;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Filters" onPress={() => { setPanel(null); setOpen(true); }} style={{ height: 38, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="filter" size={16} color={colors.text} /><T v="smallStrong">Filters</T>
          {flt.active ? <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><T v="micro" color={colors.onAccent}>{flt.active}</T></View> : null}
        </Pressable>
        <Chip label={periodLabel(flt.period)} on onClear={flt.period !== defaultPeriod ? () => flt.set({ period: null }) : undefined} />
        <Chip label={artistChip} on={names.length > 0} onClear={names.length ? () => flt.set({ artists: [] }) : undefined} />
        {withEvents ? <Chip label={eventChip} on={flt.events.length > 0} onClear={flt.events.length ? () => flt.set({ events: [] }) : undefined} /> : null}
      </ScrollView>
      <Sheet visible={open} onClose={() => setOpen(false)} title={panel === 'period' ? 'Period' : panel === 'artist' ? 'Artist' : panel === 'event' ? 'Event' : 'Filters'}
        right={panel ? <Pressable onPress={() => setPanel(null)} hitSlop={8}><T v="smallStrong" color={colors.accent}>Back</T></Pressable> : <Pressable onPress={() => flt.set({ period: null, artists: [], events: [] })} hitSlop={8}><T v="smallStrong">Reset</T></Pressable>}>
        {panel ? <ChoiceList panel={panel} opts={opts.data} flt={flt} onDone={() => setPanel(null)} /> : (
          <>
            <SheetRow icon="calendar" label="Period" value={periodLabel(flt.period)} onPress={() => setPanel('period')} />
            <SheetRow icon="star" label="Artist" value={names.length ? `${names.length} selected · ${names.join(', ')}` : 'All artists'} accent={names.length > 0} onPress={() => setPanel('artist')} />
            {withEvents ? <SheetRow icon="ticket" label="Event" value={flt.events.length ? `${flt.events.length} selected` : 'All events'} accent={flt.events.length > 0} onPress={() => setPanel('event')} /> : null}
            <T v="micro">Each filter opens its own list. Applied filters show as chips at the top of every page.</T>
            <Button label={`Show results${flt.active ? ` · ${flt.active} ${flt.active === 1 ? 'filter' : 'filters'}` : ''}`} onPress={() => setOpen(false)} />
          </>
        )}
      </Sheet>
    </>
  );
}

function SheetRow({ icon, label, value, onPress, accent }: { icon: 'calendar' | 'star' | 'ticket'; label: string; value: string; onPress: () => void; accent?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ backgroundColor: colors.surface2, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon name={icon} color={colors.text} /><View style={{ flex: 1, gap: 2 }}><T v="bodyStrong">{label}</T><T v="caption" color={accent ? colors.accent : colors.muted} lines={1}>{value}</T></View><Icon name="chev" size={16} color={colors.muted} />
    </Pressable>
  );
}

type Flt = ReturnType<typeof useFilters>;
type Opts = Awaited<ReturnType<ReturnType<typeof useApi>['m']['filters']>> | undefined;

function ChoiceList({ panel, opts, flt, onDone }: { panel: Exclude<Panel, null>; opts: Opts; flt: Flt; onDone: () => void }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>(panel === 'artist' ? flt.artists : flt.events);
  const items = useMemo(() => (panel === 'artist'
    ? (opts?.artists ?? []).map((a) => ({ id: a.id, label: a.name, sub: null as string | null }))
    : (opts?.events ?? []).filter((e) => !flt.artists.length || flt.artists.includes(e.artistId)).map((e) => ({ id: e.id, label: e.label, sub: dayMonth(e.startsAt) }))
  ).filter((i) => i.label.toLowerCase().includes(q.trim().toLowerCase())), [panel, opts, flt.artists, q]);
  if (panel === 'period') {
    return (
      <>
        {PERIODS.map((p) => (
          <Pressable key={p.value} accessibilityRole="radio" accessibilityState={{ checked: flt.period === p.value }} onPress={() => { flt.set({ period: p.value }); onDone(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: flt.period === p.value ? colors.accent : colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}>{flt.period === p.value ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} /> : null}</View>
            <T v="body">{p.label}</T>
          </Pressable>
        ))}
      </>
    );
  }
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <>
      <Row style={{ backgroundColor: colors.bg, borderRadius: 10, paddingHorizontal: 12, height: 42 }}>
        <Icon name="search" size={14} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder={panel === 'artist' ? 'Search artists' : 'Search events'} placeholderTextColor={colors.subtle} style={{ flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: 14 }} />
      </Row>
      <Pressable onPress={() => setPicked([])} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}><Check on={!picked.length} /><T v="body">{panel === 'artist' ? 'All artists' : 'All events'}</T></Pressable>
      {items.map((i) => (
        <Pressable key={i.id} onPress={() => toggle(i.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
          <Check on={picked.includes(i.id)} /><T v="body" style={{ flex: 1 }} lines={1}>{i.label}</T>{i.sub ? <T v="micro">{i.sub}</T> : null}
        </Pressable>
      ))}
      <Row><Button label="Reset" tone="secondary" onPress={() => setPicked([])} style={{ flex: 1 }} /><Button label={`Apply${picked.length ? ` · ${picked.length}` : ''}`} onPress={() => { flt.set(panel === 'artist' ? { artists: picked } : { events: picked }); onDone(); }} style={{ flex: 1 }} /></Row>
    </>
  );
}
