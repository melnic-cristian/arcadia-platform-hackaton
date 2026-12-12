import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { errorText, useAuth } from '../lib/api';
import { colors } from '../ui/tokens';
import { Button, Card, Field, T } from '../ui/ui';

/** Log in (no frame): label managers only. There is no demo password in the app. */
export function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your e-mail and password.');
    setBusy(true); setError(null);
    try { await signIn(email.trim(), password); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 14, padding: 20 }}>
          <View><T v="brand">Arcadia Sound</T><T v="h2">Management</T></View>
          <T v="small" color={colors.muted}>Sign in with your label manager account.</T>
          <Field label="Email" value={email} onChangeText={setEmail} email placeholder="you@arcadiasound.ro" />
          <Field label="Password" value={password} onChangeText={setPassword} secure />
          {error ? <T v="caption" color={colors.danger}>{error}</T> : null}
          <Button label={busy ? 'Signing in…' : 'Sign in'} loading={busy} onPress={submit} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
