import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { errorText } from '@shared/copy';
import { useEntry } from '../lib/guard';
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
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, padding: 20, maxWidth: 440, width: '100%', alignSelf: 'center', justifyContent: 'center', gap: 16 }} keyboardShouldPersistTaps="handled">
      <View>
        <Text style={[type.overline, { color: colors.accent }]}>Arcadia Sound</Text>
        <Text style={type.h1}>Talent scout</Text>
        <Text style={[type.caption, { marginTop: 6 }]}>Sign in with your label account.</Text>
      </View>
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@arcadiasound.ro" email />
      <Field label="Password" value={password} onChangeText={setPassword} secure />
      {error ? <Text style={[type.caption, { color: colors.danger }]}>{error}</Text> : null}
      <Button label={busy ? 'Signing in…' : 'Sign in'} disabled={busy || !email.trim() || !password} onPress={() => { void submit(); }} />
    </ScrollView>
  );
}
