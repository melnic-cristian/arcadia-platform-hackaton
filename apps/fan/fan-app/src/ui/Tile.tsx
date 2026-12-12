import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { imageSource } from '@ui/photos';
import { colors, radius } from '@ui/tokens';
import { Text } from './Text';

/** Where the design has a photo: the photo when there is one, otherwise a neutral tile with initials. */
export function Tile({ label, height, style, round, image }: { label: string; height?: number; style?: StyleProp<ViewStyle>; round?: number; image?: string | number | null }) {
  return (
    <View style={[s.tile, height != null && { height }, round != null && { width: round, height: round, borderRadius: round / 2 }, style]} accessibilityElementsHidden>
      {image != null ? <Image source={imageSource(image)} style={s.image} resizeMode="cover" /> : <Text variant={round && round < 60 ? 'micro' : 'h3'} tone="subtle">{label}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  tile: { backgroundColor: colors.bgSurface2, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // Bundled images have an intrinsic width and height in React Native. Set
  // both dimensions so cover scales to the tile instead of the original asset.
  image: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});
