import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { FanEventDetail } from '@contracts/fan';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dayLong, endsIn, initials, plural } from '@shared/format';
import { encodeLines, RootParams } from '../navigation/types';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { deskStyles as d, DesktopShell, Panel, PillStepper, TwoColumns, TypeOptions } from './Shell';
import { artistPhoto, eventPhoto } from '@ui/photos';

const MAX_PER_ORDER = 8;
export const DEMO_NOTE = 'Demo checkout: no real payment is taken.';

/** Show · desktop (74:756): show details on the left, the whole ticket choice in the right panel. */
export function EventDesktop() {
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
  const back = { label: 'Back to calendar', onPress: () => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs', { screen: 'Calendar' })) };

  if (q.isPending) return <DesktopShell nav="Calendar" back={back} title=" "><Skeleton rows={2} height={220} /></DesktopShell>;
  if (q.isError) return <DesktopShell nav="Calendar" back={back} title="Show"><ErrorState error={q.error} onRetry={() => q.refetch()} /></DesktopShell>;
  const e = q.data;

  return (
    <DesktopShell nav="Calendar" back={back} title={e.artist} subtitle={[`Live in ${e.city}`, e.title].filter(Boolean).join(' · ')}>
      <TwoColumns railWidth={380} rail={<TicketPanel e={e} />}>
        <Tile label={initials(e.artist)} height={eventPhoto(e.id) ? undefined : 300} style={[s.hero, eventPhoto(e.id) ? s.poster : null]} image={eventPhoto(e.id)} />
        {e.offer ? (
          <Pressable accessibilityRole="link" onPress={() => nav.navigate('Offer', { id: e.offer!.id })} style={s.offer}>
            <Icon name="d-gift" />
            <View style={s.flex}>
              <Text variant="overline" tone="accent">Offer for you · {endsIn(e.offer.endsAt)}</Text>
              <Text variant="bodyStrong">{e.offer.title}</Text>
              <Text variant="small" tone="muted">{e.offer.detail}</Text>
            </View>
            <Icon name="d-right" />
          </Pressable>
        ) : null}
        <View style={s.facts}>
          <View style={s.info}><Icon name="d-calendar-accent" /><Text variant="body">{dayLong(e.startsAt)} · doors {e.doors}</Text></View>
          <View style={s.info}><Icon name="d-pin-accent" /><Text variant="body">{e.venue}, {e.city}</Text></View>
          {e.owned ? <View style={s.info}><Icon name="d-ticket-active" /><Text variant="body">You have {plural(e.owned, 'ticket')} for this show</Text></View> : null}
        </View>
        <Text variant="h3">About the show</Text>
        <Text variant="body" tone="muted">{e.about}</Text>
        <Panel style={s.artist}>
          <Pressable accessibilityRole="link" accessibilityLabel={`Open ${e.artist}`} onPress={() => nav.navigate('Artist', { id: e.artistId })} style={s.artistLink}>
            <Tile label={initials(e.artist)} round={48} image={artistPhoto(e.artistId)} />
            <View style={s.flex}>
              <Text variant="bodyStrong">{e.artist}</Text>
              <Text variant="small" tone="muted">Arcadia Sound</Text>
            </View>
          </Pressable>
          <Button label={e.following ? `Following ${e.artist}` : `Follow ${e.artist}`} kind="secondary" style={s.followBtn} onPress={() => follow.mutate()} loading={follow.isPending} />
        </Panel>
      </TwoColumns>
    </DesktopShell>
  );
}

/** One ticket type, a count and extras; the summary is the API's quote for exactly that basket. */
function TicketPanel({ e }: { e: FanEventDetail }) {
  const nav = useNavigation();
  const open = e.ticketTypes.filter((t) => !t.soldOut);
  const [type, setType] = useState<string | null>(null);
  const [qty, setQty] = useState(2);
  const [addons, setAddons] = useState<string[]>([]);
  useEffect(() => {
    if (!type && open.length) setType([...open].sort((a, b) => a.priceLei - b.priceLei)[0].key);
  }, [type, open]);
  const lines = useMemo(() => (type ? [{ ticketType: type, qty }] : []), [type, qty]);
  const quote = useQuery({
    queryKey: ['fan', 'quote', e.id, encodeLines(lines), addons.join(',')],
    queryFn: () => api.fan.quote({ eventId: e.id, lines, addonIds: addons }),
    enabled: lines.length > 0,
    placeholderData: (prev) => prev,
  });
  const cheapest = [...open].sort((a, b) => a.priceLei - b.priceLei)[0];

  return (
    <Panel style={s.panel}>
      <View style={d.between}>
        <View>
          <Text variant="caption" tone="muted">{e.soldOut ? '' : 'From'}</Text>
          <Text variant="h2">{e.soldOut ? 'Sold out' : cheapest?.priceLabel ?? e.priceLabel}</Text>
        </View>
        {e.presale ? <Chip label="Presale" state="accent" /> : e.sellingFast && !e.soldOut ? <Chip label="Selling fast" state="accent" /> : null}
      </View>
      {e.soldOut ? <Text variant="small" tone="muted">Every ticket for this show is sold.</Text> : (
        <>
          <Text variant="smallStrong" tone="muted">Choose tickets</Text>
          <TypeOptions types={e.ticketTypes} value={type} onChange={setType} />
          <View style={d.between}>
            <Text variant="small" tone="muted">Tickets</Text>
            <PillStepper value={qty} max={MAX_PER_ORDER} onChange={setQty} />
          </View>
          {e.addons.length ? <Text variant="smallStrong" tone="muted">Make it a night</Text> : null}
          {e.addons.map((a) => {
            const on = addons.includes(a.id);
            return (
              <View key={a.id} style={s.addon}>
                <View style={s.flex}>
                  <Text variant="smallStrong">{a.title}</Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>{a.detail}</Text>
                </View>
                <Text variant="smallStrong">+{a.priceLabel}</Text>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${on ? 'Remove' : 'Add'} ${a.title}`}
                  onPress={() => setAddons((c) => (on ? c.filter((x) => x !== a.id) : [...c, a.id]))} style={[s.addBtn, on && s.addBtnOn]}>
                  <Text variant="caption" tone={on ? 'primary' : 'muted'}>{on ? 'Added' : 'Add'}</Text>
                </Pressable>
              </View>
            );
          })}
          <View style={d.divider} />
          {quote.isError ? <ErrorState error={quote.error} onRetry={() => quote.refetch()} /> : !quote.data ? <Skeleton rows={3} height={18} /> : quote.data.lines.map((l) => (
            <View key={l.label} style={d.between}>
              <Text variant={l.strong ? 'bodyStrong' : 'small'} tone={l.strong ? 'primary' : 'muted'}>{l.label}</Text>
              <Text variant={l.strong ? 'bodyStrong' : 'smallStrong'}>{l.amountLabel}</Text>
            </View>
          ))}
          <Button label="Get tickets" disabled={!type || !quote.data}
            onPress={() => nav.navigate('Checkout', { eventId: e.id, lines: encodeLines(lines), addons: addons.join(',') || undefined })} />
          <Text variant="caption" tone="subtle">
            {quote.data?.pointsToEarn ? <Text variant="caption" tone="accent">+{quote.data.pointsToEarn} loyalty points  </Text> : null}
            {DEMO_NOTE}
          </Text>
        </>
      )}
    </Panel>
  );
}

const s = StyleSheet.create({
  poster: { aspectRatio: 16 / 9, height: undefined },
  flex: { flex: 1 },
  hero: { borderRadius: radius.cardLarge },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  facts: { gap: 12 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  artist: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  artistLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  followBtn: { alignSelf: 'auto', paddingHorizontal: 20 },
  panel: { gap: 14, padding: 16 },
  addon: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong },
  addBtnOn: { backgroundColor: colors.bgSurface2, borderColor: colors.bgSurface2 },
});
