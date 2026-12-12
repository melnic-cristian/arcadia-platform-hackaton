import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius } from '@ui/tokens';

type Tone = 'surface' | 'purple' | 'highlight' | 'outline';

/** Surface card. `highlight` is the lime-bordered "this one is yours" card; `purple` the moments / loyalty note. */
export function Card({ children, tone = 'surface', onPress, style, accessibilityLabel }: {
  children: React.ReactNode; tone?: Tone; onPress?: () => void; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const st = [s.base, s[tone], style];
  if (!onPress) return <View style={st}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [...st, (pressed || hovered) && s.pressed]}>
      {children}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { borderRadius: radius.card, padding: 16, alignSelf: 'stretch' },
  surface: { backgroundColor: colors.bgSurface },
  outline: { backgroundColor: colors.bgSurface, borderWidth: 1, borderColor: colors.borderDefault },
  highlight: { backgroundColor: colors.bgSurface, borderWidth: 1.5, borderColor: colors.accent },
  purple: { backgroundColor: colors.purpleSurface, borderWidth: 1, borderColor: colors.purpleBorder },
  pressed: { opacity: 0.85 },
});
