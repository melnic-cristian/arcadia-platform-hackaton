import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { api } from '../lib/api';
import type { IconName } from '../assets/icons';
import { AppBar } from '../ui/AppBar';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { ProgressBar } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

const NEXT_AT: Record<string, number> = { Silver: 200, Gold: 500 };
const EARN_ICON: IconName[] = ['ticket-18', 'gift-18', 'star-purple'];

/** Loyalty (15:610): tier, points to the next tier, perks (next tier's locked), how to earn. */
export function LoyaltyScreen() {
  const q = useQuery({ queryKey: qk.fan.loyalty, queryFn: api.fan.loyalty });
  if (q.isPending) return <Screen nav="Profile"><Skeleton rows={3} height={100} /></Screen>;
  if (q.isError) return <Screen nav="Profile"><AppBar title="Loyalty" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const l = q.data;
  const goal = l.nextTier ? NEXT_AT[l.nextTier] : null;
  return (
    <Screen nav="Profile" gap={16}>
      <AppBar title={`${l.tier} fan`} subtitle="Arcadia Sound loyalty" />
      <Card style={s.progress}>
        <View style={s.row}>
          <Text variant="display">{l.points}</Text>
          <Text variant="small" tone="muted" style={s.flex}>{goal ? `/ ${goal} points to ${l.nextTier}` : 'points · top tier'}</Text>
        </View>
        <ProgressBar value={goal ? (l.points / goal) * 100 : 100} />
      </Card>
      <Text variant="overline" tone="muted">Your perks</Text>
      <Card style={s.list}>
        {l.perks.map((p) => <View key={p} style={s.row}><Icon name="check-accent" /><Text variant="small" style={s.flex}>{p}</Text></View>)}
        {l.nextPerks.map((p) => (
          <View key={p} style={s.row}><Icon name="lock" /><Text variant="small" tone="muted" style={s.flex}>{p}</Text>{l.nextTier ? <Chip label={l.nextTier} /> : null}</View>
        ))}
      </Card>
      <Text variant="overline" tone="muted">How to earn</Text>
      <Card style={s.list}>
        {l.howToEarn.map((h, i) => (
          <View key={h.label} style={s.row}><Icon name={EARN_ICON[i] ?? 'star-purple'} size={18} /><Text variant="small" style={s.flex}>{h.label}</Text><Text variant="smallStrong" tone="accent">+{h.points}</Text></View>
        ))}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  progress: { gap: 10, padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: { gap: 12 },
});
