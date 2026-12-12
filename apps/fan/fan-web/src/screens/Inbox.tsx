import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { InboxItem } from '@contracts/fan';
import { colors, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { ago } from '@shared/format';
import type { IconName } from '../assets/icons';
import { AppBar } from '../ui/AppBar';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '../ui/States';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

const ICON: Record<InboxItem['kind'], [IconName, IconName]> = {
  offer: ['bell-purple', 'bell'], push: ['bell-purple', 'bell'], footage: ['camera-purple', 'camera'], show: ['ticket-muted', 'ticket-muted'], news: ['star', 'star'],
};

/** Notifications inbox (15:677). Opening an item marks it read; an offer opens the claim screen. */
export function InboxScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.fan.inbox, queryFn: api.fan.inbox });
  const read = useMutation({
    mutationFn: (id: string) => api.fan.markRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.fan.inbox });
      void qc.invalidateQueries({ queryKey: qk.fan.home });
    },
  });
  const open = (i: InboxItem) => {
    if (!i.readAt) read.mutate(i.id);
    if (i.offerId) nav.navigate('Offer', { id: i.offerId });
    else if (i.kind === 'footage') nav.navigate('Tabs', { screen: 'Moments' });
    else if (i.eventId) nav.navigate('Event', { id: i.eventId });
  };
  return (
    <Screen nav="Inbox" gap={16} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <AppBar title="Notifications" subtitle={q.data?.unread ? `${q.data.unread} unread` : null} />
      {q.isPending ? <Skeleton rows={4} height={72} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data.items.length ? (
        <EmptyState title="Nothing here yet" body="Offers from the artists you follow and news about your shows land here." />
      ) : q.data.items.map((i) => {
        const unread = !i.readAt;
        return (
          <Card key={i.id} tone={unread ? 'outline' : 'surface'} onPress={() => open(i)} style={s.item} accessibilityLabel={`${unread ? 'Unread: ' : ''}${i.title}`}>
            <View style={[s.icon, unread && s.iconUnread]}><Icon name={ICON[i.kind][unread ? 0 : 1]} size={20} /></View>
            <View style={s.flex}>
              <Text variant={unread ? 'bodyStrong' : 'body'}>{i.title}</Text>
              <Text variant="caption" tone="muted">{i.body}</Text>
            </View>
            <View style={s.time}>
              <Text variant="micro" tone="subtle">{ago(i.createdAt)}</Text>
              {unread ? <Icon name="unread-dot" /> : null}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  icon: { width: 40, height: 40, borderRadius: radius.input, backgroundColor: colors.bgSurface2, alignItems: 'center', justifyContent: 'center' },
  iconUnread: { backgroundColor: colors.purpleStrong },
  time: { alignItems: 'flex-end', gap: 6 },
});
