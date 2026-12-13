import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi } from '../lib/api';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, Pressable } from 'react-native';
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
          <TestAccount app="management" onUse={(e, pw) => { setEmail(e); setPassword(pw); }} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** For the jury: the test account, shown under the form only while the API has DEMO_CREDENTIALS=on. */
function TestAccount({ app, onUse }: { app: 'management' | 'scout' | 'artist'; onUse: (email: string, password: string) => void }) {
  const api = useApi();
  const q = useQuery({ queryKey: qk.platform.demoCredentials(app), queryFn: () => api.platform.demoCredentials(app), retry: false, staleTime: Infinity });
  if (!q.data) return null;
  const c = q.data;
  return (
    <View style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: 12, padding: 12, gap: 6, backgroundColor: colors.surface }}>
      {TXT('overline', 'Test account credentials', colors.accent)}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>{TXT('small', 'Email', colors.muted)}{TXT('smallStrong', c.email, colors.text, true)}</View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>{TXT('small', 'Password', colors.muted)}{TXT('smallStrong', c.password, colors.text, true)}</View>
      <Pressable accessibilityRole="button" onPress={() => onUse(c.email, c.password)} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>{TXT('smallStrong', 'Use test account', colors.accent)}</Pressable>
    </View>
  );
}

const TXT = (v: 'overline' | 'small' | 'smallStrong', text: string, color: string, select = false) => <T v={v} color={color} style={select ? { flexShrink: 1, textAlign: 'right' } : undefined}>{text}</T>;
