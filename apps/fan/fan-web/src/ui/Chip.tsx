import React from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Text } from './Text';

type State = 'default' | 'selected' | 'tag' | 'accent';

/** For a chip on its own line (in a column), so it does not stretch. */
export const chipAlone = { alignSelf: 'flex-start' } as const;

/** Figma Chip: Default (outline), Selected (lime), Tag (grey), Accent tag (lime on soft). */
export function Chip({ label, state = 'tag', onPress, style, accessibilityLabel }: { label: string; state?: State; onPress?: () => void; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }) {
  const body = (
    <Text variant={state === 'selected' ? 'smallStrong' : 'caption'} tone={state === 'selected' ? 'onAccent' : state === 'accent' ? 'accent' : state === 'default' ? 'muted' : 'primary'} numberOfLines={1}>
      {label}
    </Text>
  );
  if (!onPress) return <Pressable disabled style={[s.base, s[state], style]}>{body}</Pressable>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ selected: state === 'selected' }} onPress={onPress} hitSlop={6} style={[s.base, s[state], style]}>
      {body}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, justifyContent: 'center' },
  default: { borderWidth: 1, borderColor: colors.borderDefault },
  selected: { backgroundColor: colors.accent },
  tag: { backgroundColor: colors.bgSurface2 },
  accent: { backgroundColor: colors.accentSoft },
});
