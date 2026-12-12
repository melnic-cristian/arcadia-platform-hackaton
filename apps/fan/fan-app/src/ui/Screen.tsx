import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@ui/tokens';
import type { NavKey } from './Nav';

/** Every screen sits in this: safe areas, 20 px padding, one scroll. `footer` stays at the bottom of short screens (the design's spacer + buttons). */
export function Screen({ children, footer, nav, gap = 20, onRefresh, refreshing = false }: {
  children: React.ReactNode; footer?: React.ReactNode; nav?: NavKey; gap?: number; onRefresh?: () => void; refreshing?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={s.root}>
      <ScrollView
        style={s.flex}
        contentContainerStyle={[s.content, { paddingTop: 20 + insets.top, paddingBottom: 32 + (nav ? 0 : insets.bottom) }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMuted} /> : undefined}
      >
        <View style={[s.column, { gap }]}>
          {children}
          {footer ? <View style={s.spacer} /> : null}
          {footer ? <View style={[s.footer, { gap: 12 }]}>{footer}</View> : null}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgBase },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, alignItems: 'center' },
  column: { flexGrow: 1, width: '100%', maxWidth: 720, alignItems: 'stretch' },
  spacer: { flexGrow: 1, minHeight: 12 },
  footer: { alignSelf: 'stretch' },
});
