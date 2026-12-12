import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { colors, fanType, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dayShort, initials } from '@shared/format';
import { useSession } from '../lib/session';
import { decodeLines, RootParams } from '../navigation/types';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { deskStyles as d, DesktopShell, Panel, TwoColumns } from './Shell';
import { eventPhoto } from '@ui/photos';

/**
 * Checkout · desktop (78:1256). Contact details come from the account (read-only: the order is tied to it);
 * the demo wallet is the only way to pay ("saved" on the API). No phone field and no hold timer: the API has neither.
 */
export function CheckoutDesktop() {
  const nav = useNavigation();
  const { user, setUser } = useSession();
  const p = useRoute<RouteProp<RootParams, 'Checkout'>>().params;
  const lines = useMemo(() => decodeLines(p.lines), [p.lines]);
  const addonIds = useMemo(() => (p.addons ?? '').split(',').filter(Boolean), [p.addons]);
  const ev = useQuery({ queryKey: qk.fan.event(p.eventId), queryFn: () => api.fan.event(p.eventId) });
  const quote = useQuery({ queryKey: ['fan', 'quote', p.eventId, p.lines, p.addons ?? ''], queryFn: () => api.fan.quote({ eventId: p.eventId, lines, addonIds }) });
  const [offers, setOffers] = useState(user?.pushOptIn ?? true);
  const pay = useMutation({
    mutationFn: async () => {
      if (offers !== (user?.pushOptIn ?? null)) setUser(await api.updateMe({ pushOptIn: offers }));
    },
    onSettled: () => nav.navigate('Processing', { mode: 'order', eventId: p.eventId, lines: p.lines, addons: p.addons, pay: 'saved' }),
  });
  const e = ev.data;
  const back = { label: 'Back to event', onPress: () => (nav.canGoBack() ? nav.goBack() : nav.navigate('Event', { id: p.eventId })) };

  return (
    <DesktopShell nav="Calendar" back={back} title="Checkout" subtitle={e ? `${e.artist} · ${dayShort(e.startsAt)} · ${e.venue}` : null}>
      <TwoColumns railWidth={380} rail={
        <Panel style={s.summary}>
          {e ? (
            <View style={s.show}>
              <Tile label={initials(e.artist)} style={s.photo} image={eventPhoto(e.id)} />
              <View style={s.flex}>
                <Text variant="bodyStrong">{e.artist}</Text>
                <Text variant="small" tone="muted">{dayShort(e.startsAt)} · doors {e.doors}</Text>
                <Text variant="small" tone="muted">{e.venue}, {e.city}</Text>
              </View>
            </View>
          ) : <Skeleton rows={1} height={80} />}
          <View style={d.divider} />
          {quote.isPending ? <Skeleton rows={3} height={18} /> : quote.isError ? <ErrorState error={quote.error} onRetry={() => quote.refetch()} /> : (
            <>
              {quote.data.lines.filter((l) => !l.strong).map((l) => (
                <View key={l.label} style={d.between}><Text variant="small" tone="muted">{l.label}</Text><Text variant="smallStrong">{l.amountLabel}</Text></View>
              ))}
              <View style={d.divider} />
              <View style={d.between}><Text variant="bodyStrong">Total</Text><Text variant="bodyStrong">{quote.data.totalLabel}</Text></View>
            </>
          )}
          <Button label={quote.data ? `Pay ${quote.data.totalLabel}` : 'Pay'} disabled={!quote.data} loading={pay.isPending} onPress={() => pay.mutate()} />
          {quote.data?.pointsToEarn ? (
            <View style={s.points}><Icon name="d-star-16" /><Text variant="caption" tone="accent">You will earn {quote.data.pointsToEarn} loyalty points</Text></View>
          ) : null}
          <Text variant="caption" tone="subtle">Demo checkout: no real payment is taken. Tickets appear in your wallet right after payment.</Text>
        </Panel>
      }>
        <Panel style={s.section}>
          <Text variant="h3">1 · Contact details</Text>
          <View style={s.fields}>
            <ReadOnly label="Full name" value={user?.displayName ?? ''} />
            <ReadOnly label="Email" value={user?.email ?? ''} />
          </View>
          <Text variant="caption" tone="subtle">Tickets go to this account. Your e-mail matches tickets bought from other sellers to your tier.</Text>
        </Panel>
        <Panel style={s.section}>
          <Text variant="h3">2 · Payment</Text>
          <View style={[d.option, d.optionOn]} accessibilityRole="radio" accessibilityState={{ checked: true }} accessibilityLabel="Demo wallet">
            <Icon name="d-radio-on" />
            <View style={s.flex}>
              <Text variant="smallStrong">Demo wallet</Text>
              <Text variant="caption" tone="muted">Instant, no real money is taken</Text>
            </View>
            <Icon name="d-wallet-18" />
          </View>
          <View style={[d.option, s.off]} accessibilityRole="radio" accessibilityState={{ checked: false, disabled: true }} accessibilityLabel="Card, not available in the demo">
            <Icon name="d-radio-off" />
            <View style={s.flex}>
              <Text variant="smallStrong">Card</Text>
              <Text variant="caption" tone="muted">Not available in the demo</Text>
            </View>
            <Icon name="d-lock-18" />
          </View>
        </Panel>
        <Checkbox value={offers} onChange={setOffers} label="Send me offers and presales for artists I follow. You can turn this off in Profile." />
      </TwoColumns>
    </DesktopShell>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.field}>
      <Text variant="caption" tone="muted">{label}</Text>
      <View style={s.input}><Text style={s.inputText} numberOfLines={1}>{value}</Text></View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 14, padding: 16 },
  fields: { flexDirection: 'row', gap: 12 },
  field: { flex: 1, gap: 8 },
  input: { height: 46, borderRadius: radius.input, backgroundColor: colors.bgSurface2, paddingHorizontal: 14, justifyContent: 'center' },
  inputText: { ...fanType.small, color: colors.textPrimary },
  off: { opacity: 0.55 },
  summary: { gap: 14, padding: 16 },
  show: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  photo: { width: 72, height: 72, borderRadius: radius.input },
  points: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
