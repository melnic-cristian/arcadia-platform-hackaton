import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi, useAuth } from '../lib/api';
import type { Nav, RootParamList } from '../nav';
import { Icon, type IconName } from './icons';
import { colors } from './tokens';
import { Row, Sheet, T } from './ui';

type Tab = { route: keyof RootParamList; label: string; icon: IconName };
const TABS: Tab[] = [
  { route: 'Overview', label: 'Overview', icon: 'home' },
  { route: 'Events', label: 'Events', icon: 'ticket' },
  { route: 'Fans', label: 'Fans', icon: 'star' },
  { route: 'News', label: 'News', icon: 'news' },
];
const SECTION: Partial<Record<keyof RootParamList, keyof RootParamList | 'More'>> = {
  Overview: 'Overview', Song: 'Overview', Events: 'Events', Event: 'Events', AddEvent: 'Events', Fans: 'Fans', News: 'News', NewsDetail: 'News',
  Campaigns: 'More', Campaign: 'More', Templates: 'More', Template: 'More', Roster: 'More',
};

/**
 * Every screen (phone frames 15:2938 …): safe areas, a header, one scroll with pull to refresh, the bottom tabs
 * Overview · Events · Fans · News · More. Detail screens get a back button.
 */
export function Screen({ title, sub, back, right, children, onRefresh, refreshing = false, overlay }: {
  title: string; sub?: string | null; back?: boolean; right?: ReactNode; children: ReactNode; onRefresh?: () => void; refreshing?: boolean; overlay?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<Nav>();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 32, gap: 12 }} keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.muted} /> : undefined}>
        <Row gap={10} style={{ alignItems: 'flex-start' }}>
          {back ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Overview'))} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
              <Icon name="back" size={16} color={colors.text} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1, gap: 2 }}><T v="h1">{title}</T>{sub ? <T v="small" color={colors.muted}>{sub}</T> : null}</View>
          {right}
        </Row>
        {children}
      </ScrollView>
      {overlay}
      <TabBar />
    </View>
  );
}

function TabBar() {
  const route = useRoute();
  const nav = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const api = useApi();
  const { token, signOut } = useAuth();
  const [more, setMore] = useState(false);
  const alerts = useQuery({ queryKey: qk.management.alerts(), queryFn: () => api.m.alerts(), enabled: !!token, staleTime: 30_000 });
  const badge: Partial<Record<string, number>> = {
    Events: alerts.data?.filter((a) => a.rule === 'pace_below').length ?? 0,
    News: alerts.data?.filter((a) => a.rule === 'news_flag').length ?? 0,
  };
  const current = SECTION[route.name as keyof RootParamList] ?? route.name;
  const go = (r: keyof RootParamList) => { setMore(false); nav.navigate(r as never); };
  return (
    <>
      <View style={{ flexDirection: 'row', backgroundColor: colors.nav, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 8 }}>
        {[...TABS, { route: 'More' as never, label: 'More', icon: 'more' as IconName }].map((t) => {
          const on = current === t.route;
          const c = on ? colors.accent : colors.subtle;
          const n = badge[t.route as string] ?? 0;
          return (
            <Pressable key={t.label} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} onPress={() => (t.label === 'More' ? setMore(true) : go(t.route))} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
              <View><Icon name={t.icon} color={c} />{n ? <View style={{ position: 'absolute', top: -4, right: -10, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}><T v="micro" color="#fff" style={{ fontSize: 10 }}>{n}</T></View> : null}</View>
              <T v="micro" color={c}>{t.label}</T>
            </Pressable>
          );
        })}
      </View>
      <Sheet visible={more} onClose={() => setMore(false)} title="More">
        <MoreRow icon="send" label="Campaigns" onPress={() => go('Campaigns')} />
        <MoreRow icon="template" label="Action templates" onPress={() => go('Templates')} />
        <MoreRow icon="users" label="Roster" onPress={() => go('Roster')} />
        <MoreRow icon="plus" label="Add event" onPress={() => go('AddEvent')} />
        <MoreRow icon="logout" label="Sign out" danger onPress={() => { setMore(false); signOut(); }} />
      </Sheet>
    </>
  );
}

function MoreRow({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ backgroundColor: colors.surface2, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon name={icon} color={danger ? colors.danger : colors.text} /><T v="bodyStrong" color={danger ? colors.danger : colors.text} style={{ flex: 1 }}>{label}</T>{danger ? null : <Icon name="chev" size={16} color={colors.muted} />}
    </Pressable>
  );
}
