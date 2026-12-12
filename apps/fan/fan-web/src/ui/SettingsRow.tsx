import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Icon } from './Icon';
import { Text } from './Text';

/** Figma "Settings row": label, value, chevron. With `right`, the row shows that instead of the chevron. */
export function SettingsRow({ label, value, onPress, right }: { label: string; value?: string | null; onPress?: () => void; right?: React.ReactNode }) {
  const body = (
    <>
      <Text variant="body" style={s.flex}>{label}</Text>
      {value ? <Text variant="small" tone="muted">{value}</Text> : null}
      {right ?? <Icon name="chevron-muted" />}
    </>
  );
  if (!onPress) return <View style={s.row}>{body}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed]}>{body}</Pressable>;
}

const s = StyleSheet.create({
  row: { minHeight: 56, borderRadius: radius.button, backgroundColor: colors.bgSurface, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
});
