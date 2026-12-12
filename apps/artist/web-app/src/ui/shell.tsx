import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { ReactNode } from 'react';
import { useApi, useAuth } from '../lib/api';
import type { Nav } from '../nav';
import { colors, space } from './tokens';
import { type } from './ui';
import { Icon } from './icons';

const ITEMS: { route: 'Home' | 'Calendar' | 'Performance' | 'News' | 'Footage'; phone: string; desktop: string; icon: 'home' | 'calendar' | 'trend' | 'news' | 'film' }[] = [
  { route: 'Home', phone: 'Home', desktop: 'Home', icon: 'home' },
  { route: 'Calendar', phone: 'Calendar', desktop: 'Calendar', icon: 'calendar' },
  { route: 'Performance', phone: 'Stats', desktop: 'Performance', icon: 'trend' },
  { route: 'News', phone: 'News', desktop: 'News', icon: 'news' },
  { route: 'Footage', phone: 'Footage', desktop: 'Footage', icon: 'film' },
];

function activeRoute(name: string): string {
  if (name === 'Show') return 'Calendar';
  if (name === 'Song') return 'Performance';
  if (name === 'NewsDetail') return 'News';
  if (name === 'FootageShow' || name === 'Clip') return 'Footage';
  return name;
}

export function useLayout() {
  const { width } = useWindowDimensions();
  return { width, phone: width < 768, desktop: width >= 768 };
}

export function Shell({ children, tabs = true }: { children: ReactNode; tabs?: boolean }) {
  const { phone } = useLayout();
  return (
    <View style={{ flex: 1, flexDirection: phone ? 'column' : 'row', backgroundColor: colors.bg }}>
      {!phone ? <Sidebar /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      {phone && tabs ? <TabBar /> : null}
    </View>
  );
}

function Sidebar() {
  const route = useRoute();
  const nav = useNavigation<Nav>();
  const current = activeRoute(route.name);
  const api = useApi();
  const { token, signOut } = useAuth();
  const me = useQuery({ queryKey: qk.artist.me, queryFn: () => api.artist.me(), enabled: !!token });
  return (
    <View style={{ width: 232, backgroundColor: colors.nav, borderRightWidth: 1, borderRightColor: colors.border, padding: space.lg, justifyContent: 'space-between' }}>
      <View style={{ gap: 20 }}>
        <View>
          <Text style={[type.overline, { color: colors.accent }]}>Arcadia Sound</Text>
          <Text style={type.h3}>Artist</Text>
        </View>
        <View style={{ gap: 4 }}>
          {ITEMS.map((item) => {
            const on = current === item.route;
            return (
              <Pressable key={item.route} onPress={() => nav.navigate(item.route as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 10, backgroundColor: on ? colors.surface : 'transparent' }}>
                <Icon name={item.icon} color={on ? colors.accent : colors.subtle} />
                <Text style={[type.bodyStrong, { color: on ? colors.accent : colors.muted, fontWeight: on ? '600' : '500' }]}>{item.desktop}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Pressable onPress={signOut} style={{ gap: 4 }}>
        <Text style={type.smallStrong}>{me.data?.name ?? 'Artist'}</Text>
        <Text style={type.micro}>{me.data?.manager ? `Manager: ${me.data.manager}` : 'Sign out'}</Text>
        <Text style={[type.micro, { color: colors.accent }]}>Sign out</Text>
      </Pressable>
    </View>
  );
}

function TabBar() {
  const route = useRoute();
  const nav = useNavigation<Nav>();
  const current = activeRoute(route.name);
  return (
    <View style={{ height: 68, backgroundColor: colors.nav, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', paddingBottom: 8 }}>
      {ITEMS.map((item) => {
        const on = current === item.route;
        const color = on ? colors.accent : colors.subtle;
        return (
          <Pressable key={item.route} onPress={() => nav.navigate(item.route as never)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <Icon name={item.icon} color={color} />
            <Text style={[type.micro, { color }]}>{item.phone}</Text>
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
