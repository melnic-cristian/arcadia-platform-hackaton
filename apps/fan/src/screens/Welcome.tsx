import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@ui/tokens';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

export function WelcomeScreen() {
  const nav = useNavigation();
  return (
    <Screen auth footer={<>
      <Button label="Create account" onPress={() => nav.navigate('SignUp')} />
      <Button label="Log in" kind="secondary" onPress={() => nav.navigate('Login')} />
    </>}>
      <View style={s.hero} accessibilityElementsHidden>
        <Text variant="display" tone="accent" align="center">ARCADIA{'\n'}SOUND</Text>
      </View>
      <View style={s.copy}>
        <Text variant="overline" tone="accent">Arcadia Sound</Text>
        <Text variant="display">Every show. One app.</Text>
        <Text variant="body" tone="muted">Tickets, add-ons and your moments from every Arcadia Sound event, in one place.</Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { height: 400, maxHeight: 400, borderRadius: radius.hero, backgroundColor: colors.bgSurface2, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: 10 },
});
