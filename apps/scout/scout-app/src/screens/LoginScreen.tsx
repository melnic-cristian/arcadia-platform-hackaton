import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorText } from '@shared/copy';
import { useEntry } from '../lib/guard';
import { Button, Field, type } from '../ui/ui';
import { colors } from '../ui/tokens';

export function LoginScreen() {
  const { auth } = useEntry('public');
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = !busy && Boolean(email.trim()) && Boolean(password);

  async function submit() {
    if (!ready) return;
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
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1, gap: 12, paddingHorizontal: 16, paddingTop: insets.top + 18, paddingBottom: insets.bottom + 16,
          maxWidth: 440, width: '100%', alignSelf: 'center',
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 2 }}>
          <Text style={[type.overline, { color: colors.accent }]}>Arcadia Sound</Text>
          <Text style={type.h3}>Talent scout</Text>
        </View>
        <View style={{ gap: 2, marginTop: 12 }}>
          <Text style={type.h2}>Sign in</Text>
          <Text style={type.caption}>Use your label account.</Text>
        </View>
        <Field label="Email" icon="mail" value={email} onChangeText={setEmail} placeholder="you@arcadiasound.ro" email returnKeyType="next" />
        <Field label="Password" value={password} onChangeText={setPassword} secure returnKeyType="go" onSubmitEditing={() => { void submit(); }} />
        {error ? <Text style={[type.caption, { color: colors.danger }]}>{error}</Text> : null}
        <View style={{ flex: 1, minHeight: 24 }} />
        <Button label={busy ? 'Signing in…' : 'Sign in'} disabled={!ready} onPress={() => { void submit(); }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
