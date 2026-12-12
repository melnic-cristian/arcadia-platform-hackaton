import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { USER_NAME, USER_ROLE } from '@shared/copy';
import { useApi, useAuth } from '../lib/api';
import type { Nav, RootParamList } from '../nav';
import { colors, space } from './tokens';
import { pagePad, type } from './ui';
import { Icon, type IconName } from './icons';

type Tab = 'Discover' | 'Watchlist' | 'Compare' | 'Pipeline' | 'Signed';
const ITEMS: { route: Tab; icon: IconName }[] = [
  { route: 'Discover', icon: 'compass' },
  { route: 'Watchlist', icon: 'eye' },
  { route: 'Compare', icon: 'columns' },
  { route: 'Pipeline', icon: 'kanban' },
  { route: 'Signed', icon: 'check' },
];
const PHONE_ORDER: Tab[] = ['Discover', 'Watchlist', 'Pipeline', 'Compare', 'Signed'];

function activeRoute(name: string): string {
  if (name === 'Profile') return 'Discover';
  return name;
}

export function useLayout() {
  const { width } = useWindowDimensions();
  return { width, phone: width < 768, desktop: width >= 768 };
}

function useOpenSpikes(): number {
  const api = useApi();
  const { token } = useAuth();
  const watch = useQuery({ queryKey: qk.scout.watchlist('30d'), queryFn: () => api.scout.watchlist('30d'), enabled: !!token });
  return watch.data?.spikes.filter((s) => !s.loggedAt).length ?? 0;
}

/** Tablet/desktop: 232 px sidebar. Phone: bottom tabs (Figma 37:1148). Children scroll inside. */
export function Shell({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { phone, desktop } = useLayout();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, flexDirection: phone ? 'column' : 'row', backgroundColor: colors.bg, paddingTop: insets.top }}>
      {!phone ? <Sidebar /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        {scroll ? <ScrollView contentContainerStyle={pagePad(desktop)} keyboardShouldPersistTaps="handled">{children}</ScrollView> : children}
      </View>
      {phone ? <TabBar bottom={insets.bottom} /> : null}
    </View>
  );
}

function Sidebar() {
  const route = useRoute();
  const nav = useNavigation<Nav>();
  const current = activeRoute(route.name);
  const { signOut } = useAuth();
  const spikes = useOpenSpikes();
  return (
    <View style={{ width: 232, backgroundColor: colors.nav, borderRightWidth: 1, borderRightColor: colors.border, padding: space.lg, justifyContent: 'space-between' }}>
      <View style={{ gap: 20 }}>
        <View>
          <Text style={[type.overline, { color: colors.accent }]}>Arcadia Sound</Text>
          <Text style={type.h3}>Talent scout</Text>
        </View>
        <View style={{ gap: 2 }}>
          {ITEMS.map((item) => {
            const on = current === item.route;
            return (
              <Pressable key={item.route} onPress={() => nav.navigate(item.route as keyof RootParamList as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 8, backgroundColor: on ? colors.bg : 'transparent' }}>
                <Icon name={item.icon} color={on ? colors.accent : colors.muted} size={18} />
                <Text style={[type.smallStrong, { color: on ? colors.text : colors.muted, flex: 1 }]}>{item.route}</Text>
                {item.route === 'Watchlist' && spikes ? <Text style={[type.micro, { color: colors.danger, backgroundColor: colors.dangerSoft, borderRadius: 9, paddingHorizontal: 6, overflow: 'hidden' }]}>{spikes}</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
      <Pressable onPress={signOut} style={{ gap: 2 }}>
        <Text style={type.smallStrong}>{USER_NAME}</Text>
        <Text style={type.micro}>{USER_ROLE}</Text>
        <Text style={[type.micro, { color: colors.accent, marginTop: 4 }]}>Sign out</Text>
      </Pressable>
    </View>
  );
}

function TabBar({ bottom }: { bottom: number }) {
  const route = useRoute();
  const nav = useNavigation<Nav>();
  const current = activeRoute(route.name);
  const spikes = useOpenSpikes();
  return (
    <View style={{ height: 60 + Math.max(bottom, 8), paddingBottom: Math.max(bottom, 8), backgroundColor: colors.nav, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row' }}>
      {PHONE_ORDER.map((name) => {
        const item = ITEMS.find((i) => i.route === name)!;
        const on = current === item.route;
        const color = on ? colors.accent : colors.subtle;
        return (
          <Pressable key={item.route} onPress={() => nav.navigate(item.route as never)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <View>
              <Icon name={item.icon} color={color} />
              {item.route === 'Watchlist' && spikes ? <View style={{ position: 'absolute', top: -2, right: -4, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger }} /> : null}
            </View>
            <Text style={[type.micro, { color }]}>{item.route}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onPress} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="back" color={colors.text} size={16} />
    </Pressable>
  );
}

export function SignOutLink() {
  const { phone } = useLayout();
  const { signOut } = useAuth();
  if (!phone) return null;
  return (
    <Pressable onPress={signOut} style={{ paddingVertical: 12 }}>
      <Text style={type.caption}>Sign out</Text>
    </Pressable>
  );
}
