import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { api } from '../lib/api';
import { countdown, endsIn, plural } from '@shared/format';
import type { RootParams } from '../navigation/types';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip, chipAlone } from '../ui/Chip';
import { Stepper } from '../ui/Controls';
import { EventRow } from '../ui/EventRow';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

const KIND: Record<string, string> = { early_access: 'Early access', perk: 'Perk', discount: 'Discount', bundle: 'Bundle' };

/** Offer card + claim sheet (Presale 12:516 and Add-ons patterns): what you get, ends in, quantity within the limit, total. */
export function OfferScreen() {
  const nav = useNavigation();
  const { id } = useRoute<RouteProp<RootParams, 'Offer'>>().params;
  const q = useQuery({ queryKey: qk.fan.offer(id), queryFn: () => api.fan.offer(id) });
  const [qty, setQty] = useState(1);
  const [type, setType] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const o = q.data;
  const typeKey = type ?? o?.ticketType ?? o?.ticketTypes.find((t) => !t.soldOut)?.key ?? null;
  const quote = useQuery({
    queryKey: ['fan', 'quote', 'offer', id, typeKey, qty],
    queryFn: () => api.fan.quote({ eventId: o!.eventId, ticketType: typeKey!, qty, offerId: id, addonIds: [] }),
    enabled: Boolean(o && typeKey && o.open && o.remainingForYou > 0),
  });

  if (q.isPending) return <Screen nav="Inbox"><Skeleton rows={1} height={44} /><Skeleton rows={3} height={80} /></Screen>;
  if (q.isError || !o) return <Screen nav="Inbox"><AppBar title="Offer" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const left = countdown(o.endsAt, now);
  const max = Math.max(1, Math.min(o.remainingForYou, o.capLeft ?? Infinity, 8));
  const canClaim = o.open && o.remainingForYou > 0 && (o.capLeft == null || o.capLeft > 0) && Boolean(typeKey);
  const total = quote.data?.lines.find((l) => l.strong);

  return (
    <Screen nav="Inbox" gap={18} footer={<>
      {canClaim ? (
        <>
          {total ? <View style={s.line}><Text variant="bodyStrong" style={s.flex}>{total.label}</Text><Text variant="bodyStrong">{total.amountLabel}</Text></View> : null}
          <Button label="Claim offer" onPress={() => nav.navigate('Processing', { mode: 'claim', offerId: o.id, qty, ticketType: typeKey ?? undefined })} />
        </>
      ) : (
        <Button label={o.claimed ? 'View your tickets' : 'See the show'} kind="secondary" onPress={() => (o.claimed ? nav.navigate('Tabs', { screen: 'Tickets' }) : nav.navigate('Event', { id: o.eventId }))} />
      )}
      <Button label="Not now" kind="ghost" onPress={() => nav.goBack()} />
    </>}>
      <AppBar title={KIND[o.kind] ?? 'Offer'} />
      <Chip label={`${KIND[o.kind] ?? 'Offer'} · ${o.open ? endsIn(o.endsAt, now) : 'ended'}`} state="accent" style={chipAlone} />
      <Text variant="display">{o.title}</Text>
      <Text variant="body" tone="muted">{o.detail}</Text>
      <EventRow day={o.event.day} weekday={o.event.weekday} title={o.event.artist} meta={`${o.event.venue} · ${o.event.city}`} trailing={o.claimed ? 'Claimed' : KIND[o.kind]} onPress={() => nav.navigate('Event', { id: o.eventId })} />
      {left && o.open ? (
        <Card tone="purple" style={s.countdown}>
          <Icon name="clock" />
          <View style={s.flex}>
            <Text variant="caption" tone="purple">Offer ends in</Text>
            <Text variant="h2">{left}</Text>
          </View>
        </Card>
      ) : null}
      {canClaim ? (
        <>
          {o.ticketTypes.length > 1 && !o.ticketType ? (
            <View style={s.types}>
              {o.ticketTypes.map((t) => <Chip key={t.key} label={`${t.label} · ${t.priceLabel}`} state={t.key === typeKey ? 'selected' : 'default'} onPress={t.soldOut ? undefined : () => setType(t.key)} />)}
            </View>
          ) : null}
          <Card style={s.qty}>
            <View style={s.flex}>
              <Text variant="bodyStrong">{o.ticketTypes.find((t) => t.key === typeKey)?.label ?? 'Tickets'}</Text>
              <Text variant="caption" tone="muted">{o.ticketTypes.find((t) => t.key === typeKey)?.priceLabel} each · up to {plural(max, 'ticket')}</Text>
            </View>
            <Stepper label="tickets" value={qty} min={1} max={max} onChange={setQty} />
          </Card>
          {quote.data?.lines.filter((l) => !l.strong).map((l) => (
            <View key={l.label} style={s.line}><Text variant="small" tone="muted" style={s.flex}>{l.label}</Text><Text variant="small">{l.amountLabel}</Text></View>
          ))}
          {quote.data?.pointsToEarn ? <Chip label={`+${quote.data.pointsToEarn} loyalty points`} state="accent" style={chipAlone} /> : null}
        </>
      ) : (
        <Text variant="small" tone="muted">{o.claimed && o.remainingForYou === 0 ? 'You have used this offer.' : !o.open ? 'This offer has ended.' : 'This offer is fully claimed.'}</Text>
      )}
      <Text variant="caption" tone="subtle">Limit of {plural(o.perFanLimit, 'ticket')} per fan.{o.loyaltyBonus ? ` Claiming earns +${o.loyaltyBonus} points.` : ''} Demo checkout: no real payment is taken.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
