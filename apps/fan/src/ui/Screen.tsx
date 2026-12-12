import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@ui/tokens';
import { useLayout } from '../lib/layout';
import { NavKey, Sidebar } from './Nav';

/**
 * Every screen sits in this: safe areas, 20 px padding, one scroll. Phone = full width; desktop web = left nav and a
 * centred 720 px column. `footer` stays at the bottom of short screens (the design's spacer + buttons).
 */
export function Screen({ children, footer, nav, gap = 20, onRefresh, refreshing = false, auth }: {
  children: React.ReactNode; footer?: React.ReactNode; nav?: NavKey; gap?: number; onRefresh?: () => void; refreshing?: boolean; auth?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useLayout();
  const body = (
    <ScrollView
      style={s.flex}
      contentContainerStyle={[s.content, { paddingTop: 20 + (isDesktop ? 12 : insets.top), paddingBottom: 32 + (nav && !isDesktop ? 0 : insets.bottom) }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMuted} /> : undefined}
    >
      <View style={[s.column, { gap }]}>
        {children}
        {footer ? <View style={s.spacer} /> : null}
        {footer ? <View style={[s.footer, { gap: 12 }]}>{footer}</View> : null}
      </View>
    </ScrollView>
  );
  if (!isDesktop || auth) return <View style={s.root}>{isDesktop ? <View style={s.authWrap}>{body}</View> : body}</View>;
  return (
    <View style={[s.root, s.row]}>
      <Sidebar active={nav} />
      {body}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgBase },
  row: { flexDirection: 'row' },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, alignItems: 'center' },
  column: { flexGrow: 1, width: '100%', maxWidth: 720, alignItems: 'stretch' },
  spacer: { flexGrow: 1, minHeight: 12 },
  footer: { alignSelf: 'stretch' },
  authWrap: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 480 },
});
