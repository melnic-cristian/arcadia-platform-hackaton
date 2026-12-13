import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi } from '../lib/api';
import { useState } from 'react';
import { ScrollView, Text, View, Pressable } from 'react-native';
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
      <TestAccount app="artist" onUse={(e, pw) => { setEmail(e); setPassword(pw); }} />
    </ScrollView>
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

const TXT = (v: 'overline' | 'small' | 'smallStrong', text: string, color: string, select = false) => <Text selectable={select} style={[type[v], { color }, select ? { flexShrink: 1, textAlign: 'right' } : null]}>{text}</Text>;
