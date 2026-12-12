import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Icon } from './Icon';
import type { IconName } from '../assets/icons';
import { Text } from './Text';

type Kind = 'primary' | 'secondary' | 'ghost' | 'light' | 'danger';

export function Button({ label, onPress, kind = 'primary', loading, disabled, icon, style, testID, size = 'regular' }: {
  label: string; onPress?: () => void; kind?: Kind; loading?: boolean; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; testID?: string; size?: 'regular' | 'small';
}) {
  const off = disabled || loading;
  const tone = kind === 'primary' || kind === 'light' ? 'onAccent' : kind === 'ghost' ? 'muted' : kind === 'danger' ? 'danger' : 'primary';
  return (
    <Pressable
      testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off, busy: loading }}
      onPress={off ? undefined : onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [s.base, s[kind], off && s.off, (pressed || hovered) && !off && s.pressed, style]}
    >
      {loading ? (
        <ActivityIndicator color={kind === 'primary' || kind === 'light' ? colors.textOnAccent : colors.textPrimary} />
      ) : (
        <View style={s.row}>
          {icon ? <Icon name={icon} /> : null}
          <Text variant={size === 'small' ? 'smallStrong' : 'button'} tone={tone}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { height: 52, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.bgBase, borderWidth: 1, borderColor: colors.borderStrong },
  ghost: {},
  light: { backgroundColor: colors.lightSurface },
  danger: { borderWidth: 1, borderColor: colors.danger },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
});
