import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '@ui/tokens';
import { useUnread } from '../lib/unread';
import type { TabParams } from '../navigation/types';
import type { IconName } from '../assets/icons';
import { CountBadge } from './Controls';
import { Icon } from './Icon';
import { Text } from './Text';

export type NavKey = keyof TabParams | 'Inbox';
const TABS: { key: keyof TabParams; label: string; icon: IconName }[] = [
  { key: 'Home', label: 'Home', icon: 'home' },
  { key: 'Calendar', label: 'Calendar', icon: 'calendar' },
  { key: 'Tickets', label: 'Tickets', icon: 'ticket' },
  { key: 'Moments', label: 'Moments', icon: 'camera' },
  { key: 'Profile', label: 'Profile', icon: 'user' },
];

/** Phone: Figma "Tab bar" (76 px, five tabs). */
export function TabBar({ active, onSelect }: { active: keyof TabParams; onSelect: (k: keyof TabParams) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingBottom: Math.max(8, insets.bottom) }]} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = t.key === active;
        return (
          <Pressable key={t.key} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => onSelect(t.key)} style={s.tab}>
            <Icon name={t.icon} color={on ? colors.accent : colors.textSubtle} />
            <Text variant="micro" tone={on ? 'accent' : 'subtle'}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Desktop web: left nav, 232 px (DESIGN §5: Home · Calendar · Tickets · Moments · Inbox · Profile). */
export function Sidebar({ active }: { active?: NavKey }) {
  const nav = useNavigation();
  const unread = useUnread();
  const items: { key: NavKey; label: string; icon: IconName }[] = [...TABS.slice(0, 4), { key: 'Inbox', label: 'Inbox', icon: 'bell' }, TABS[4]];
  return (
    <View style={s.side}>
      <Text variant="overline" tone="accent" style={s.logo}>Arcadia Sound</Text>
      {items.map((t) => {
        const on = t.key === active;
        return (
          <Pressable key={t.key} accessibilityRole="link" accessibilityLabel={t.label} accessibilityState={{ selected: on }}
            onPress={() => (t.key === 'Inbox' ? nav.navigate('Inbox') : nav.navigate('Tabs', { screen: t.key }))}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [s.item, on && s.itemOn, hovered && !on && s.itemHover]}>
            <View>
              <Icon name={t.icon} color={on ? colors.accent : colors.textMuted} size={20} />
              {t.key === 'Inbox' ? <CountBadge n={unread} /> : null}
            </View>
            <Text variant="bodyStrong" tone={on ? 'primary' : 'muted'}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.bgNav, borderTopWidth: 1, borderTopColor: colors.borderDefault, minHeight: 76, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  side: { width: 232, backgroundColor: colors.bgNav, borderRightWidth: 1, borderRightColor: colors.borderDefault, paddingVertical: 24, paddingHorizontal: 16, gap: 4 },
  logo: { paddingHorizontal: 12, marginBottom: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 44, paddingHorizontal: 12, borderRadius: radius.input },
  itemOn: { backgroundColor: colors.bgSurface },
  itemHover: { backgroundColor: colors.bgSurface },
});
