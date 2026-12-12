import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Text } from './Text';

/** Where the design has a photo the data does not: a neutral tile with initials. */
export function Tile({ label, height, style, round }: { label: string; height?: number; style?: StyleProp<ViewStyle>; round?: number }) {
  return (
    <View style={[s.tile, height != null && { height }, round != null && { width: round, height: round, borderRadius: round / 2 }, style]} accessibilityElementsHidden>
      <Text variant={round && round < 60 ? 'micro' : 'h3'} tone="subtle">{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  tile: { backgroundColor: colors.bgSurface2, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
