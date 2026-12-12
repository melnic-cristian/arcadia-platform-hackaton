import { useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { InboxItem } from '@contracts/fan';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { ago, initials, plural } from '@shared/format';
import type { IconName } from '../assets/icons';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { deskStyles as d, DesktopShell, Panel, PillStepper, TypeOptions, useDeskWidth } from './Shell';
import { eventPhoto } from '@ui/photos';

const ICON: Record<InboxItem['kind'], IconName> = { offer: 'd-gift-20', push: 'd-send-20', footage: 'd-camera-20', show: 'd-calendar-20', news: 'd-star-20' };
const KIND: Record<string, string> = { early_access: 'Early access', perk: 'Offer for you', discount: 'Offer for you', bundle: 'Offer for you' };
const ENDS = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' });

/**
 * Inbox · desktop (75:1223): the list on the left, the open item on the right. An offer opens its claim panel in place.
 * Also serves the Offer route (`/offers/:id`) on desktop.
 */
export function InboxDesktop() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const offerRoute = (useRoute().params as { id?: string } | undefined)?.id;
  const q = useQuery({ queryKey: qk.fan.inbox, queryFn: api.fan.inbox });
  const [selected, setSelected] = useState<string | null>(null);
  const read = useMutation({
    mutationFn: (id: string) => api.fan.markRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.fan.inbox });
      void qc.invalidateQueries({ queryKey: qk.fan.home });
    },
  });
  const items = q.data?.items ?? [];
  const narrow = useDeskWidth() < 1000;
  useEffect(() => {
    if (selected || !items.length) return;
    const fromRoute = offerRoute ? items.find((i) => i.offerId === offerRoute) : undefined;
    if (fromRoute) setSelected(fromRoute.id);
    else if (!offerRoute) setSelected(items[0].id);
  }, [items, selected, offerRoute]);
  const item = items.find((i) => i.id === selected);
  useEffect(() => {
    if (item && !item.readAt && !read.isPending) read.mutate(item.id);
  }, [item, read]);
  const offerId = item?.offerId ?? (!item ? offerRoute : undefined);

  return (
    <DesktopShell nav="Inbox" title="Inbox" subtitle="Offers, presales and your moments">
      {q.isPending ? <Skeleton rows={4} height={64} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !items.length && !offerRoute ? (
        <Panel><EmptyState title="Nothing here yet" body="Offers from the artists you follow and news about your shows land here." /></Panel>
      ) : (
        <View style={s.cols}>
          <Panel style={[s.list, narrow && s.listNarrow]}>
            {items.map((i) => {
              const on = i.id === selected;
              return (
                <Pressable key={i.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${i.readAt ? '' : 'Unread: '}${i.title}`}
                  onPress={() => setSelected(i.id)} style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [s.item, on && s.itemOn, hovered && !on && s.itemHover]}>
                  <View style={[s.icon, on && s.iconOn]}><Icon name={ICON[i.kind]} /></View>
                  <View style={s.flex}>
                    <Text variant={i.readAt ? 'small' : 'smallStrong'} numberOfLines={1}>{i.title}</Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>{i.body}</Text>
                  </View>
                  <View style={s.time}>
                    <Text variant="caption" tone="subtle">{ago(i.createdAt)}</Text>
                    {!i.readAt ? <View style={s.dot} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </Panel>
          <View style={s.detail}>
            {offerId ? <OfferPanel id={offerId} /> : item ? (
              <Panel style={s.note}>
                <Text variant="overline" tone="muted">{item.artist ?? 'Arcadia Sound'} · {ago(item.createdAt)}</Text>
                <Text variant="h2">{item.title}</Text>
                <Text variant="body" tone="muted">{item.body}</Text>
                {item.kind === 'footage' ? <Button label="Open moments" style={s.cta} onPress={() => nav.navigate('Tabs', { screen: 'Moments' })} />
                  : item.eventId ? <Button label="See the show" style={s.cta} onPress={() => nav.navigate('Event', { id: item.eventId! })} /> : null}
              </Panel>
            ) : null}
          </View>
        </View>
      )}
    </DesktopShell>
  );
}

/** The claim panel: what you get, a ticket type within the offer, a count within the fan's limit, and the API's quote. */
function OfferPanel({ id }: { id: string }) {
  const nav = useNavigation();
  const narrow = useDeskWidth() < 1000;
  const q = useQuery({ queryKey: qk.fan.offer(id), queryFn: () => api.fan.offer(id) });
  const [qty, setQty] = useState(1);
  const [type, setType] = useState<string | null>(null);
  useEffect(() => { setQty(1); setType(null); }, [id]);
  const o = q.data;
  const typeKey = type ?? o?.ticketType ?? o?.ticketTypes.find((t) => !t.soldOut)?.key ?? null;
  const canClaim = Boolean(o && o.open && o.remainingForYou > 0 && (o.capLeft == null || o.capLeft > 0) && typeKey);
  const quote = useQuery({
    queryKey: ['fan', 'quote', 'offer', id, typeKey, qty],
    queryFn: () => api.fan.quote({ eventId: o!.eventId, ticketType: typeKey!, qty, offerId: id, addonIds: [] }),
    enabled: canClaim,
    placeholderData: (prev) => prev,
  });
  if (q.isPending) return <Panel tone="highlight"><Skeleton rows={3} height={60} /></Panel>;
  if (q.isError || !o) return <Panel tone="highlight"><ErrorState error={q.error} onRetry={() => q.refetch()} /></Panel>;
  const max = Math.max(1, Math.min(o.remainingForYou, o.capLeft ?? Infinity, 8));
  const types = o.ticketType ? o.ticketTypes.filter((t) => t.key === o.ticketType) : o.ticketTypes;
  const gets = [
    o.detail,
    o.loyaltyBonus ? `+${o.loyaltyBonus} loyalty points when you claim` : null,
    `Up to ${plural(o.perFanLimit, 'ticket')} per fan${o.capLeft != null ? `, while ${o.capLeft} last` : ''}`,
  ].filter(Boolean) as string[];

  return (
    <Panel tone="highlight" style={s.offer}>
      <Text variant="overline" tone="accent">{KIND[o.kind] ?? 'Offer'} · {o.open ? `ends ${ENDS.format(new Date(o.endsAt))}` : 'ended'}</Text>
      <Text variant="h1">{o.title}</Text>
      <Pressable accessibilityRole="link" onPress={() => nav.navigate('Event', { id: o.eventId })} style={s.show}>
        <View style={d.dateBox}>
          <Text variant="micro" tone="muted">{o.event.weekday.toUpperCase()}</Text>
          <Text variant="h3" tone="accent">{o.event.day}</Text>
          <Text variant="micro" tone="muted">{o.event.month.toUpperCase()}</Text>
        </View>
        <Tile label={initials(o.event.artist)} style={d.photo} image={eventPhoto(o.event.id)} />
        <View style={s.flex}>
          <Text variant="bodyStrong">{[o.event.artist, o.event.title].filter(Boolean).join(' · ')}</Text>
          <Text variant="small" tone="muted">{o.event.venue}, {o.event.city} · doors {o.event.doors}</Text>
        </View>
        <Icon name="d-right" />
      </Pressable>
      <View style={[s.offerCols, narrow && s.offerColsStacked]}>
        <View style={s.gets}>
          <Text variant="smallStrong" tone="muted">What you get</Text>
          {gets.map((g) => <View key={g} style={s.get}><Icon name="d-check-16" /><Text variant="small" style={s.flex}>{g}</Text></View>)}
        </View>
        <View style={[s.claim, narrow && s.claimStacked]}>
          {canClaim ? (
            <>
              {types.length > 1 ? <TypeOptions types={types} value={typeKey} onChange={setType} /> : (
                <View style={d.between}><Text variant="smallStrong">{types[0]?.label}</Text><Text variant="smallStrong">{types[0]?.priceLabel}</Text></View>
              )}
              <View style={d.between}><Text variant="small" tone="muted">Tickets</Text><PillStepper value={qty} max={max} onChange={setQty} /></View>
              {quote.data?.lines.map((l) => (
                <View key={l.label} style={d.between}>
                  <Text variant={l.strong ? 'bodyStrong' : 'small'} tone={l.strong ? 'primary' : 'muted'}>{l.label}</Text>
                  <Text variant={l.strong ? 'bodyStrong' : 'smallStrong'}>{l.amountLabel}</Text>
                </View>
              ))}
              <Button label="Claim offer" disabled={!quote.data} onPress={() => nav.navigate('Processing', { mode: 'claim', offerId: o.id, qty, ticketType: typeKey ?? undefined })} />
            </>
          ) : (
            <>
              <Text variant="small" tone="muted">{o.claimed && o.remainingForYou === 0 ? 'You have used this offer.' : !o.open ? 'This offer has ended.' : 'This offer is fully claimed.'}</Text>
              <Button label={o.claimed ? 'View your tickets' : 'See the show'} kind="secondary" onPress={() => (o.claimed ? nav.navigate('Tabs', { screen: 'Tickets' }) : nav.navigate('Event', { id: o.eventId }))} />
            </>
          )}
        </View>
      </View>
      <Text variant="caption" tone="subtle">Sent by Arcadia Sound to fans who follow {o.event.artist}. Demo checkout: no real payment is taken.</Text>
    </Panel>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  cols: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  list: { width: 360, padding: 8, gap: 2 },
  listNarrow: { width: 280 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.button },
  itemOn: { backgroundColor: colors.accentSoft },
  itemHover: { backgroundColor: colors.bgSurface2 },
  icon: { width: 40, height: 40, borderRadius: radius.input, backgroundColor: colors.bgSurface2, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: colors.bgBase },
  time: { alignItems: 'flex-end', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  detail: { flex: 1, minWidth: 0 },
  note: { gap: 14, padding: 24 },
  cta: { alignSelf: 'flex-start', paddingHorizontal: 24 },
  offer: { gap: 18, padding: 24, borderRadius: radius.cardLarge },
  show: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 12, borderRadius: radius.card, backgroundColor: colors.bgSurface2 },
  offerCols: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  gets: { flex: 1, gap: 12 },
  get: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  offerColsStacked: { flexDirection: 'column', alignItems: 'stretch' },
  claimStacked: { width: 'auto' },
  claim: { width: 280, gap: 12, padding: 14, borderRadius: radius.card, backgroundColor: colors.bgSurface2 },
});
