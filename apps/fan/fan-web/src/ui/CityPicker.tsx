import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { useLayout } from '../lib/layout';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { Text } from './Text';

/** Figma "City picker" pill; opens a sheet with the cities that have shows. */
export function CityPicker({ city, cities, onChange }: { city: string; cities: string[]; onChange: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  const { isDesktop } = useLayout();
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`City: ${city}. Change`} onPress={() => setOpen(true)} style={s.pill}>
        <Icon name={isDesktop ? 'd-pin' : 'pin'} />
        <Text variant="smallStrong">{city}</Text>
        <Icon name={isDesktop ? 'd-down' : 'down'} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={[s.backdrop, isDesktop && s.backdropCenter]} onPress={() => setOpen(false)} accessibilityLabel="Close">
          <Pressable style={[s.sheet, isDesktop && s.dialog]} onPress={() => undefined}>
            <Text variant="h3">Your city</Text>
            <Text variant="small" tone="muted">Shows in your city come first on Home.</Text>
            <View style={s.chips}>
              {cities.map((c) => <Chip key={c} label={c} state={c === city ? 'selected' : 'default'} onPress={() => { setOpen(false); if (c !== city) onChange(c); }} />)}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 22, backgroundColor: colors.bgSurface, borderWidth: 1, borderColor: colors.borderDefault },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 520, backgroundColor: colors.bgSurface, borderTopLeftRadius: radius.cardLarge, borderTopRightRadius: radius.cardLarge, padding: 20, paddingBottom: 36, gap: 12 },
  backdropCenter: { justifyContent: 'center' },
  dialog: { maxWidth: 440, borderRadius: radius.cardLarge, paddingBottom: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
});
