import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '@ui/tokens';
import { Icon } from './Icon';
import { Text } from './Text';

/** Figma "App bar": round back button, title, optional subtitle, optional right action. */
export function AppBar({ title, subtitle, onBack, right, noBack }: { title: string; subtitle?: string | null; onBack?: () => void; right?: React.ReactNode; noBack?: boolean }) {
  const nav = useNavigation();
  const back = onBack ?? (() => (nav.canGoBack() ? nav.goBack() : nav.navigate('Tabs' as never)));
  return (
    <View style={s.row}>
      {noBack ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={8} style={s.back}>
          <Icon name="back" />
        </Pressable>
      )}
      <View style={s.titles}>
        <Text variant="h2" numberOfLines={1}>{title}</Text>
        {subtitle ? <Text variant="small" tone="muted" numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch' },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, gap: 2 },
});
