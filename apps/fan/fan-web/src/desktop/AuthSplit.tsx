import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors } from '@ui/tokens';
import { SoundBackground } from '../ui/SoundBackground';
import { AuthSlides } from './AuthSlides';
import { Text } from '../ui/Text';

/** Log in · desktop (78:1401): the brand on the left half, the form centred on the right. */
export function AuthSplit({ children }: { children: React.ReactNode }) {
  return (
    <View style={s.root}>
      <SoundBackground origin={{ x: 0.44, y: 0.55 }} />
      <View style={s.brand}>
        <View style={s.logo}>
          <Text variant="overline" tone="accent">Arcadia Sound</Text>
          <Text variant="caption" tone="muted">Fan app</Text>
        </View>
        <AuthSlides />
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
  brand: { width: '44%', maxWidth: 640, backgroundColor: 'rgba(14, 14, 20, 0.35)', borderRightWidth: 1, borderRightColor: colors.borderDefault, paddingHorizontal: 56, paddingTop: 36, paddingBottom: 48, gap: 40, justifyContent: 'space-between' },
  logo: { gap: 2 },
  formWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  form: { width: '100%', maxWidth: 420, gap: 18 },
});
