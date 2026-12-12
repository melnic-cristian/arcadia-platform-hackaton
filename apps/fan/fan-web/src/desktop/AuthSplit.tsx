import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Text } from '../ui/Text';

/** Log in · desktop (78:1401): the brand on the left half, the form centred on the right. */
export function AuthSplit({ children }: { children: React.ReactNode }) {
  return (
    <View style={s.root}>
      <View style={s.brand}>
        <View style={s.logo}>
          <Text variant="overline" tone="accent">Arcadia Sound</Text>
          <Text variant="caption" tone="muted">Fan app</Text>
        </View>
        <View style={s.story}>
          <View style={s.photo} accessibilityElementsHidden><Text variant="display" tone="accent" align="center">ARCADIA{'\n'}SOUND</Text></View>
          <Text variant="display">Every show, every moment, one wallet.</Text>
          <Text variant="body" tone="muted">Tickets, after-parties and the clips you appear in, for every Arcadia Sound artist.</Text>
        </View>
        <Text variant="caption" tone="subtle">© 2026 Arcadia Sound · Demo build</Text>
      </View>
      <ScrollView style={s.flex} contentContainerStyle={s.formWrap} keyboardShouldPersistTaps="handled">
        <View style={s.form}>{children}</View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bgBase },
  flex: { flex: 1 },
  brand: { width: '44%', maxWidth: 640, backgroundColor: colors.bgNav, borderRightWidth: 1, borderRightColor: colors.borderDefault, paddingHorizontal: 56, paddingVertical: 56, justifyContent: 'space-between' },
  logo: { gap: 2 },
  story: { gap: 16 },
  photo: { height: 380, maxHeight: '48%' as unknown as number, borderRadius: radius.cardLarge, backgroundColor: colors.bgSurface2, alignItems: 'center', justifyContent: 'center' },
  formWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  form: { width: '100%', maxWidth: 420, gap: 18 },
});
