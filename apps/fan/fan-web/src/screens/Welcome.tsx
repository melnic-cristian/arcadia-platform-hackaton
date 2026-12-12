import { useIsFocused, useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CompactAuthSlides } from '@shared/CompactAuthSlides';
import { useLayout } from '../lib/layout';
import { authSlideImages } from '../ui/authSlideImages';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

export function WelcomeScreen() {
  const nav = useNavigation();
  const isFocused = useIsFocused();
  const { isDesktop } = useLayout();
  return (
    <Screen auth split footer={<>
      <Button label="Create account" onPress={() => nav.navigate('SignUp')} />
      <Button label="Log in" kind="secondary" onPress={() => nav.navigate('Login')} />
    </>}>
      {!isDesktop ? <CompactAuthSlides active={isFocused} images={authSlideImages} /> : null}
      <View style={s.copy}>
        <Text variant="overline" tone="accent">Arcadia Sound</Text>
        <Text variant="display">Every show. One app.</Text>
        <Text variant="body" tone="muted">Tickets, add-ons and your moments from every Arcadia Sound event, in one place.</Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  copy: { gap: 10 },
});
