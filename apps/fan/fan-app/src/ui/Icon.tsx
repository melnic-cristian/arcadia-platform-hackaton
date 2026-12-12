import React, { useMemo } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { IconName, icons } from '../assets/icons';

/** A Figma icon in its slot. `size` is the slot (defaults to the design's); `color` recolours every stroke and fill. */
export function Icon({ name, size, color, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const i = icons[name];
  const box = size ?? i.box;
  const scale = box / i.box;
  const xml = useMemo(() => (color ? i.xml.replace(/(stroke|fill)="(?!none)#[0-9A-Fa-f]{3,8}"/g, `$1="${color}"`) : i.xml), [i, color]);
  return (
    <View style={[{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }, style]} pointerEvents="none">
      <SvgXml xml={xml} width={i.width * scale} height={i.height * scale} />
    </View>
  );
}
