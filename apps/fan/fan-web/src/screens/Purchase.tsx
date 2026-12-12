import { useNavigation, useRoute, RouteProp, StackActions } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { colors } from '@ui/tokens';
import { api } from '../lib/api';
import { useLayout } from '../lib/layout';
import { dayShort, plural } from '@shared/format';
import { decodeLines, encodeLines, RootParams } from '../navigation/types';
import type { IconName } from '../assets/icons';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip, chipAlone } from '../ui/Chip';
import { Radio, Stepper } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

const MAX_PER_ORDER = 8;
const DEMO_NOTE = 'Demo checkout: no real payment is taken.';

function useEvent(eventId: string) {
  return useQuery({ queryKey: qk.fan.event(eventId), queryFn: () => api.fan.event(eventId) });
}

/** Choose tickets (10:230): a stepper on every ticket type, up to 8 tickets in one order. */
export function ChooseTicketsScreen() {
  const nav = useNavigation();
  const { eventId } = useRoute<RouteProp<RootParams, 'ChooseTickets'>>().params;
  const ev = useEvent(eventId);
  const [qty, setQty] = useState<Record<string, number>>({});
  useEffect(() => {
    // Start with 2 of the cheapest type that has seats, as in the design.
    if (ev.data && !Object.keys(qty).length) {
      const first = ev.data.ticketTypes.filter((t) => !t.soldOut).sort((a, b) => a.priceLei - b.priceLei)[0];
      if (first) setQty({ [first.key]: 2 });
    }
  }, [ev.data, qty]);

  if (ev.isPending) return <Screen nav="Calendar"><Skeleton rows={3} height={92} /></Screen>;
  if (ev.isError) return <Screen nav="Calendar"><AppBar title="Choose tickets" /><ErrorState error={ev.error} onRetry={() => ev.refetch()} /></Screen>;
  const e = ev.data;
  const total = Object.values(qty).reduce((s, n) => s + n, 0);
  const lines = e.ticketTypes.filter((t) => (qty[t.key] ?? 0) > 0).map((t) => ({ ticketType: t.key, qty: qty[t.key], label: t.label, sum: qty[t.key] * t.priceLei }));

  return (
    <Screen nav="Calendar" footer={<>
      {lines.map((l) => (
        <View key={l.ticketType} style={s.line}><Text variant="bodyStrong" style={s.flex}>{l.qty} × {l.label}</Text><Text variant="bodyStrong">{lei(l.sum)}</Text></View>
      ))}
      <Button label="Continue" disabled={!total} onPress={() => nav.navigate('AddOns', { eventId, lines: encodeLines(lines) })} />
    </>}>
      <AppBar title="Choose tickets" subtitle={`${e.artist} · ${dayShort(e.startsAt)}`} />
      {e.ticketTypes.map((t) => {
        const n = qty[t.key] ?? 0;
        return (
          <Card key={t.key} tone={n ? 'highlight' : 'outline'} style={s.type}>
            <View style={s.flex}>
              <Text variant="bodyStrong">{t.label}</Text>
              <Text variant="caption" tone="muted">{t.description}</Text>
              <Text variant="smallStrong">{t.soldOut ? 'Sold out' : t.priceLabel}</Text>
            </View>
            {t.soldOut ? <Chip label="Sold out" /> : (
              <Stepper label={t.label} value={n} max={n + MAX_PER_ORDER - total} onChange={(v) => setQty((q) => ({ ...q, [t.key]: Math.max(0, v) }))} />
            )}
          </Card>
        );
      })}
      <Text variant="caption" tone="subtle">Up to {MAX_PER_ORDER} tickets in one order.</Text>
    </Screen>
  );
}

const lei = (n: number) => `${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} lei`;

/** Add-ons (10:291). */
export function AddOnsScreen() {
  const nav = useNavigation();
  const p = useRoute<RouteProp<RootParams, 'AddOns'>>().params;
  const ev = useEvent(p.eventId);
  const [chosen, setChosen] = useState<string[]>([]);
  if (ev.isPending) return <Screen nav="Calendar"><Skeleton rows={3} height={68} /></Screen>;
  if (ev.isError) return <Screen nav="Calendar"><AppBar title="Make it a night" /><ErrorState error={ev.error} onRetry={() => ev.refetch()} /></Screen>;
  const go = (ids: string[]) => nav.navigate('Checkout', { eventId: p.eventId, lines: p.lines, addons: ids.join(',') || undefined });
  return (
    <Screen nav="Calendar" footer={<>
      <Button label="Continue to checkout" onPress={() => go(chosen)} />
      <Button label="Skip extras" kind="ghost" onPress={() => go([])} />
    </>}>
      <AppBar title="Make it a night" subtitle="Optional extras for your tickets" />
      {ev.data.addons.map((a) => {
        const on = chosen.includes(a.id);
        return (
          <Card key={a.id} tone={on ? 'highlight' : 'surface'} style={s.addon}>
            <View style={s.flex}>
              <Text variant="bodyStrong">{a.title}</Text>
              <Text variant="caption" tone="muted">{a.detail}</Text>
            </View>
            <Text variant="small" tone="muted">+{a.priceLabel}</Text>
            <Button label={on ? 'Added' : 'Add'} kind="secondary" size="small" style={s.addBtn} onPress={() => setChosen((c) => (on ? c.filter((x) => x !== a.id) : [...c, a.id]))} />
          </Card>
        );
      })}
      <Card tone="purple" style={s.note}><Icon name="star-purple" /><Text variant="small" style={s.flex}>Any add-on earns +20 loyalty points.</Text></Card>
    </Screen>
  );
}

type Pay = 'apple' | 'google' | 'saved' | 'new';
const PAY: { key: Pay; title: string; sub: string; icon: IconName; button: string }[] = [
  { key: 'apple', title: 'Apple Pay', sub: 'Fastest: confirm on your phone', icon: 'phone', button: 'Pay with Apple Pay' },
  { key: 'google', title: 'Google Pay', sub: 'Pay with your Google account', icon: 'phone', button: 'Pay with Google Pay' },
  { key: 'saved', title: 'Saved card', sub: 'Demo card on file', icon: 'card', button: 'Pay with saved card' },
  { key: 'new', title: 'A new card', sub: 'No card details are asked in the demo', icon: 'card', button: 'Pay' },
];

/** Checkout · payment options (30:617). The order summary is the API's quote. */
export function CheckoutScreen() {
  const nav = useNavigation();
  const p = useRoute<RouteProp<RootParams, 'Checkout'>>().params;
  const lines = useMemo(() => decodeLines(p.lines), [p.lines]);
  const addonIds = useMemo(() => (p.addons ?? '').split(',').filter(Boolean), [p.addons]);
  const ev = useEvent(p.eventId);
  const quote = useQuery({ queryKey: ['fan', 'quote', p.eventId, p.lines, p.addons ?? ''], queryFn: () => api.fan.quote({ eventId: p.eventId, lines, addonIds }) });
  const [pay, setPay] = useState<Pay>('apple');
  const [open, setOpen] = useState(true);
  const option = PAY.find((x) => x.key === pay)!;

  return (
    <Screen nav="Calendar" footer={<>
      <Text variant="caption" tone="subtle" align="center">{DEMO_NOTE}</Text>
      <Button kind="light" label={`${option.button}${quote.data ? ` · ${quote.data.totalLabel}` : ''}`} disabled={!quote.data}
        onPress={() => nav.navigate('Processing', { mode: 'order', eventId: p.eventId, lines: p.lines, addons: p.addons, pay })} />
    </>}>
      <AppBar title="Checkout" subtitle={ev.data ? `${ev.data.artist} · ${dayShort(ev.data.startsAt)}` : null} />
      <Card style={s.summary}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel="Order summary" onPress={() => setOpen(!open)} style={s.line}>
          <Text variant="overline" tone="muted" style={s.flex}>Order summary</Text>
          <Icon name="down-16" style={open ? s.flip : undefined} />
        </Pressable>
        {quote.isPending ? <Skeleton rows={3} height={20} /> : quote.isError ? <ErrorState error={quote.error} onRetry={() => quote.refetch()} /> : (
          (open ? quote.data.lines : quote.data.lines.filter((l) => l.strong)).map((l) => (
            <View key={l.label} style={s.line}>
              <Text variant={l.strong ? 'bodyStrong' : 'body'} tone={l.strong ? 'primary' : 'muted'} style={s.flex}>{l.label}</Text>
              <Text variant={l.strong ? 'bodyStrong' : 'body'}>{l.amountLabel}</Text>
            </View>
          ))
        )}
        {quote.data?.pointsToEarn ? <Chip label={`+${quote.data.pointsToEarn} loyalty points`} state="accent" style={chipAlone} /> : null}
      </Card>
      <Text variant="overline" tone="muted">Pay with</Text>
      {PAY.map((o) => (
        <Card key={o.key} tone={pay === o.key ? 'highlight' : 'outline'} onPress={() => setPay(o.key)} style={s.pay} accessibilityLabel={o.title}>
          <Icon name={o.icon} />
          <View style={s.flex}>
            <Text variant="bodyStrong">{o.title}</Text>
            <Text variant="caption" tone="muted">{o.sub}</Text>
          </View>
          <Radio on={pay === o.key} />
        </Card>
      ))}
    </Screen>
  );
}

/** Processing payment (30:769): the demo always succeeds after 1.5 s. Used for orders and offer claims. */
export function ProcessingScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const p = useRoute<RouteProp<RootParams, 'Processing'>>().params;
  const started = useRef(false);
  const runKey = JSON.stringify(p);
  const run = useMutation({
    mutationFn: async () => {
      const wait = new Promise((r) => setTimeout(r, 1500));
      const res = p.mode === 'order'
        ? api.fan.createOrder({ eventId: p.eventId, lines: decodeLines(p.lines), addonIds: (p.addons ?? '').split(',').filter(Boolean), payMethod: p.pay })
        : api.fan.claimOffer(p.offerId, { qty: p.qty, ticketType: p.ticketType });
      const [r] = await Promise.all([res, wait]);
      return r;
    },
    onSuccess: (r) => {
      for (const key of [qk.fan.home, ['fan', 'tickets'], ['fan', 'events'], ['fan', 'event'], qk.fan.loyalty, qk.fan.inbox, ['fan', 'offer'], qk.platform.me]) void qc.invalidateQueries({ queryKey: key });
      nav.dispatch(StackActions.replace('Confirmed', { orderId: r.orderId, tickets: r.ticketIds.length, points: r.pointsEarned, eventId: r.eventId, pay: p.mode === 'order' ? p.pay : undefined }));
    },
  });
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // On web a reload of this URL would place the order again: each basket is sent once per tab.
    if (alreadySent(runKey)) nav.dispatch(StackActions.replace('Tabs', { screen: 'Tickets' }));
    else {
      markSent(runKey);
      run.mutate();
    }
  }, [run, runKey, nav]);

  if (run.isError) return (
    <Screen nav="Tickets" footer={<><Button label="Try again" onPress={() => run.mutate()} /><Button label="Back" kind="ghost" onPress={() => nav.goBack()} /></>}>
      <View style={s.center}>
        <Text variant="h2" align="center">Payment did not go through</Text>
        <Text variant="body" tone="muted" align="center">{run.error instanceof Error ? run.error.message : 'Try again.'}</Text>
      </View>
    </Screen>
  );
  return (
    <Screen auth>
      <View style={s.center}>
        <Spinner />
        <Text variant="h2" align="center">Confirming payment…</Text>
        <Text variant="body" tone="muted" align="center">This only takes a moment. Do not close the app.</Text>
      </View>
    </Screen>
  );
}

const sentKey = 'arcadia-fan.sent';
function alreadySent(key: string): boolean {
  if (Platform.OS !== 'web') return false;
  try {
    return (JSON.parse(window.sessionStorage.getItem(sentKey) ?? '[]') as string[]).includes(key);
  } catch {
    return false;
  }
}
function markSent(key: string): void {
  if (Platform.OS !== 'web') return;
  try {
    const list = JSON.parse(window.sessionStorage.getItem(sentKey) ?? '[]') as string[];
    window.sessionStorage.setItem(sentKey, JSON.stringify([...list.slice(-20), key]));
  } catch {
    /* private mode: nothing to remember */
  }
}

function Spinner() {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return <Animated.View style={[s.selfCenter, { transform: [{ rotate }] }]}><Icon name="spinner" /></Animated.View>;
}

const PAID_WITH: Record<string, string> = { apple: 'Apple Pay', google: 'Google Pay', saved: 'saved card', new: 'new card' };

/** Payment confirmed (30:778). */
export function ConfirmedScreen() {
  const nav = useNavigation();
  const { isDesktop } = useLayout();
  const p = useRoute<RouteProp<RootParams, 'Confirmed'>>().params;
  return (
    <Screen nav="Tickets" footer={<>
      <Button label="View tickets" onPress={() => { nav.dispatch(StackActions.popToTop()); nav.navigate('Tabs', { screen: 'Tickets' }); }} />
      <Button label="Back to home" kind="ghost" onPress={() => { nav.dispatch(StackActions.popToTop()); nav.navigate('Tabs', { screen: 'Home' }); }} />
    </>}>
      <View style={s.center}>
        <View style={s.success}><Icon name="check-40" /></View>
        <Text variant="display" align="center">Payment confirmed</Text>
        <Text variant="small" tone="muted" align="center">Order #{p.orderId.slice(0, 8).toUpperCase()}{p.pay ? ` · paid with ${isDesktop && p.pay === 'saved' ? 'demo wallet' : PAID_WITH[p.pay] ?? p.pay}` : ''}</Text>
        <Card style={s.recap}>
          <View style={s.info}><Icon name="ticket-accent" /><Text variant="body" style={s.flex}>{plural(Number(p.tickets), 'ticket')} added to your wallet</Text></View>
          <View style={s.info}><Icon name="mail" /><Text variant="body" tone="muted" style={s.flex}>Your tickets are in the app. {DEMO_NOTE}</Text></View>
        </Card>
        {Number(p.points) ? <Chip label={`+${p.points} loyalty points`} state="accent" style={s.selfCenter} /> : null}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  type: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addon: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  addBtn: { width: 76, height: 44, alignSelf: 'center', borderRadius: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summary: { gap: 10 },
  flip: { transform: [{ rotate: '180deg' }] },
  pay: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  center: { flexGrow: 1, alignItems: 'stretch', justifyContent: 'center', gap: 16, paddingVertical: 40 },
  success: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  recap: { gap: 10 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  selfCenter: { alignSelf: 'center' },
});
