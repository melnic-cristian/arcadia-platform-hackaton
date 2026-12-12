import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { ApiError } from '@client';
import { useEntry, errorText } from '../lib/guard';
import { Button, Field, type } from '../ui/ui';
import { colors } from '../ui/tokens';

export function LoginScreen() {
  const { auth } = useEntry('public');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await auth.signIn(email.trim(), password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, padding: 20, maxWidth: 440, width: '100%', alignSelf: 'center', justifyContent: 'center', gap: 16 }}>
      <View>
        <Text style={[type.overline, { color: colors.accent }]}>Arcadia Sound</Text>
        <Text style={type.h1}>Artist</Text>
        <Text style={[type.caption, { marginTop: 6 }]}>Sign in with the account your manager set up.</Text>
      </View>
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@artist.com" email />
      <Field label="Password" value={password} onChangeText={setPassword} secure />
      {error ? <Text style={[type.caption, { color: colors.danger }]}>{error}</Text> : null}
      <Button label={busy ? 'Signing in…' : 'Sign in'} disabled={busy || !email.trim() || !password} onPress={() => { void submit(); }} />
    </ScrollView>
  );
}
