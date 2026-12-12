import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { ScoutDisco, WatchlistQuery } from '@contracts/scout';
import { confidenceText, contactIcon, DISCO_FOOTER, errorText, PERIODS } from '@shared/copy';
import { useToast } from '../lib/api';
import { useEntry } from '../lib/guard';
import { compareStore, useScoutAction, useWatchToggle } from '../lib/actions';
import type { Nav, RootParamList } from '../nav';
import { DiscoMascot, Icon } from '../ui/icons';
import { ProspectRow } from '../ui/rows';
import { Shell, useLayout } from '../ui/shell';
import { colors } from '../ui/tokens';
import { AiTag, Bullets, Button, Chip, EmptyCard, Overline, PageHead, ScreenState, SheetScreen, styles, type } from '../ui/ui';

export function WatchlistScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const watch = useWatchToggle();
  const [period, setPeriod] = useState<WatchlistQuery['period']>('7d');
  const list = useQuery({ queryKey: qk.scout.watchlist(period), queryFn: () => api.scout.watchlist(period), placeholderData: keepPreviousData });
  const items = list.data?.items ?? [];
  const open = list.data?.spikes.filter((s) => !s.loggedAt) ?? [];

  return (
    <Shell>
      <PageHead title="Watchlist" sub={`${items.length} ${items.length === 1 ? 'artist' : 'artists'} you follow`} demo={items.some((i) => i.demo)} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {PERIODS.map((p) => <Chip key={p.key} label={p.label} on={period === p.key} onPress={() => setPeriod(p.key)} />)}
      </View>
      <ScreenState loading={list.isPending} error={list.isError ? errorText(list.error) : null} onRetry={() => { void list.refetch(); }}>
        {open.map((s) => (
          <Pressable key={s.id} onPress={() => nav.navigate('Disco', { spikeId: s.id, prospectId: s.prospectId, pseudonym: s.pseudonym })} style={{ flexDirection: 'row', gap: 12, padding: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent, borderLeftWidth: 3, borderRadius: 12 }}>
            <Icon name="trend" color={colors.accent} size={18} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={type.smallStrong}>{s.title}</Text>
              <Text style={type.caption}>About {s.multiple.toFixed(1).replace(/\.0$/, '')}× the usual daily gain.</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}><DiscoMascot size={16} /><Text style={[type.caption, { color: colors.accent }]}>Ask Disco</Text></View>
            </View>
          </Pressable>
        ))}
        {items.length ? (
          <View style={{ gap: 8 }}>
            {items.map((row, i) => (
              <ProspectRow key={row.id} row={row} rank={i + 1} wide={desktop} line={row.note} selected={!!row.spike && !row.spike.loggedAt} onPress={() => nav.navigate('Profile', { id: row.id })} onStar={desktop ? () => watch.mutate(row) : undefined} />
            ))}
          </View>
        ) : <EmptyCard title="Nobody on your watchlist yet" body="Star an artist on Discover to follow their numbers here. Disco flags sudden jumps." />}
      </ScreenState>
    </Shell>
  );
}

const ACTION_SUB: Record<ScoutDisco['actions'][number]['kind'], string> = {
  log_spike: 'Adds the jump to the card log, marked as from Disco',
  add_to_pipeline: 'Starts a card in Discovered with the jump logged',
  compare: 'Same signals, side by side',
  open_contacts: 'From public profiles; reaching out stays with you',
};

/** Figma 38:1477. Disco appears only for a spike and only offers actions this app can run. */
export function DiscoScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const toast = useToast();
  const { spikeId, prospectId, pseudonym } = useRoute<RouteProp<RootParamList, 'Disco'>>().params;
  const [contacts, setContacts] = useState(false);
  const disco = useQuery({ queryKey: qk.scout.disco(spikeId), queryFn: () => api.scout.disco(spikeId) });
  const card = useQuery({ queryKey: qk.scout.card(prospectId), queryFn: () => api.scout.card(prospectId), enabled: contacts });
  const log = useScoutAction((a, _: void) => a.scout.logSpike(spikeId), () => {
    toast(`Spike logged on ${pseudonym}'s pipeline card.`);
    nav.goBack();
    nav.navigate('Card', { id: prospectId });
  });

  const run = (a: ScoutDisco['actions'][number]) => {
    if (a.kind === 'log_spike' || a.kind === 'add_to_pipeline') log.mutate();
    if (a.kind === 'compare') {
      const ids = [prospectId, ...(a.withIds ?? [])];
      compareStore.set(ids);
      nav.goBack();
      nav.navigate('Compare', { ids: ids.join(',') });
    }
    if (a.kind === 'open_contacts') setContacts(true);
  };

  return (
    <SheetScreen title="Disco" sub="AI assistant · reading this page" left={<DiscoMascot size={26} />} onClose={() => nav.goBack()}>
      <ScreenState loading={disco.isPending} error={disco.isError ? errorText(disco.error) : null} onRetry={() => { void disco.refetch(); }}>
        {disco.data ? (
          <View style={{ borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, overflow: 'hidden' }}>
            <View style={{ padding: 14, borderLeftWidth: 3, borderLeftColor: colors.accent, backgroundColor: colors.surface2 }}><Text style={type.h3}>{disco.data.heading}</Text></View>
            <View style={{ padding: 14, gap: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
              <View style={{ flexDirection: 'row', gap: 6 }}><Overline>What I see</Overline>{disco.data.whatISee.ai ? <AiTag /> : null}</View>
              <Bullets items={disco.data.whatISee.bullets} />
            </View>
            <View style={{ padding: 14, gap: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Overline>What you can do</Overline>
              {disco.data.actions.map((a, i) => (
                <View key={a.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.smallStrong}>{a.label}</Text>
                    <Text style={type.micro}>{ACTION_SUB[a.kind]}</Text>
                  </View>
                  <Button small tone={i === 0 ? 'primary' : 'secondary'} label={a.kind === 'log_spike' ? 'Log' : a.kind === 'add_to_pipeline' ? 'Add' : a.kind === 'compare' ? 'Open' : 'Show'} disabled={log.isPending} onPress={() => run(a)} />
                </View>
              ))}
              {contacts ? card.data?.contacts.map((c) => (
                <View key={`${c.kind}-${c.display}`} style={[styles.row, { alignItems: 'flex-start' }]}>
                  <Icon name={contactIcon(c.kind)} color={colors.muted} size={16} />
                  <View style={{ flex: 1 }}>
                    <Text style={type.smallStrong} selectable>{c.display}</Text>
                    <Text style={type.micro}>{c.label} · {c.source} · {confidenceText(c.confidence)}</Text>
                  </View>
                </View>
              )) : null}
            </View>
          </View>
        ) : null}
      </ScreenState>
      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <Icon name="info" color={colors.subtle} size={14} />
        <Text style={[type.micro, { color: colors.subtle, flex: 1 }]}>{DISCO_FOOTER}</Text>
      </View>
    </SheetScreen>
  );
}
