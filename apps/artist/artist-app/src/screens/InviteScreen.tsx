import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError, qk } from '@client';
import type { RootParamList } from '../nav';
import { useApi } from '../lib/api';
import { useEntry, errorText } from '../lib/guard';
import { Button, Card, Field, ScreenState, type } from '../ui/ui';
import { colors } from '../ui/tokens';

type Props = NativeStackScreenProps<RootParamList, 'Invite'>;

export function InviteScreen({ route, navigation }: Props) {
  const { auth } = useEntry('public');
  const api = useApi();
  const code = route.params.code;
  const invite = useQuery({ queryKey: qk.artist.invite(code), queryFn: () => api.artist.invite(code) });
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function accept() {
    if (password.length < 10) {
      setError('Use at least 10 characters.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await auth.acceptInvite(code, password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : errorText(e));
      setBusy(false);
    }
  }

  const data = invite.data;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: 18, gap: 12, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <View>
        <Text style={[type.overline, { color: colors.accent }]}>Arcadia Sound</Text>
        <Text style={type.h3}>Artist</Text>
      </View>
      <Steps step={1} />
      <Text style={type.micro}>Step 1 of 4 · Account</Text>
      <ScreenState loading={invite.isLoading} error={invite.isError ? errorText(invite.error) : null} onRetry={() => { void invite.refetch(); }}>
        {data?.status === 'expired' ? (
          <Card>
            <Text style={type.h2}>This invite has expired</Text>
            <Text style={type.caption}>Ask your manager for a new one.</Text>
          </Card>
        ) : null}
        {data?.status === 'accepted' ? (
          <Card>
            <Text style={type.h2}>This invite was already used</Text>
            <Text style={type.caption}>Sign in with the password you created.</Text>
            <Button label="Sign in" onPress={() => navigation.navigate('Login')} />
          </Card>
        ) : null}
        {data?.status === 'valid' ? (
          <View style={{ flex: 1, gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.purpleSurface, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={[type.h3, { color: colors.purpleText }]}>{data.initials}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={type.h2}>Welcome, {data.artistName}</Text>
                <Text style={type.caption}>{data.invitedBy} invited you to the Artist app.</Text>
              </View>
            </View>
            <Field label="Email" value={data.emailMasked} editable={false} />
            <Field label="Create a password" value={password} onChangeText={setPassword} secure />
            <Text style={type.caption}>Your shows, your numbers, news about you and clips from your shows. Your contract stays outside the app.</Text>
            {error ? <Text style={[type.caption, { color: colors.danger }]}>{error}</Text> : null}
            <View style={{ flex: 1, minHeight: 24 }} />
            <Button label={busy ? 'Creating your account…' : 'Accept invite and continue'} disabled={busy} onPress={() => { void accept(); }} />
          </View>
        ) : null}
      </ScreenState>
    </ScrollView>
  );
}

export function Steps({ step }: { step: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? colors.accent : colors.surface2 }} />
      ))}
    </View>
  );
}
