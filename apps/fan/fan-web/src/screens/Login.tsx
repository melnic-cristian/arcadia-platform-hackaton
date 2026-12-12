import { useIsFocused, useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '@ui/tokens';
import { CompactAuthSlides } from '@shared/CompactAuthSlides';
import { useLayout } from '../lib/layout';
import { useSession } from '../lib/session';
import { AppBar } from '../ui/AppBar';
import { authSlideImages } from '../ui/authSlideImages';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Screen } from '../ui/Screen';
import { SocialAuth } from '../ui/SocialAuth';
import { Text } from '../ui/Text';

export function LoginScreen() {
  const nav = useNavigation();
  const isFocused = useIsFocused();
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isDesktop } = useLayout();

  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your e-mail and password.');
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not log in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen auth split footer={
      <Pressable accessibilityRole="link" onPress={() => nav.navigate('SignUp')}>
        <Text variant="smallStrong" tone="muted" align="center">New here? Create an account</Text>
      </Pressable>
    }>
      {isDesktop ? (
        <View style={s.titles}><Text variant="h1">Log in</Text><Text variant="small" tone="muted">Welcome back. Your tickets are waiting.</Text></View>
      ) : <>
        <AppBar title="Welcome back" />
        <CompactAuthSlides active={isFocused} images={authSlideImages} />
      </>}
      <Input label="Email" placeholder="you@example.com" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} error={error} />
      <Button label="Log in" onPress={submit} loading={busy} />
      <SocialAuth mode="login" dividerLabel="or" />
      <View style={s.divider}><View style={s.line} /><Text variant="caption" tone="subtle">Demo accounts</Text><View style={s.line} /></View>
      <Text variant="caption" tone="subtle" align="center">Use the demo fan account from your team, or create a new one.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  titles: { gap: 6, marginBottom: 6 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.borderDefault },
});
