import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { Platform } from '@contracts/artist';
import { useApi } from '../lib/api';
import { errorText, useEntry } from '../lib/guard';
import { Steps } from './InviteScreen';
import { Button, Card, Field, ScreenState, type } from '../ui/ui';
import { colors } from '../ui/tokens';

export function OnboardingScreen() {
  const { api, me } = useEntry('onboarding');
  const [previewDone, setPreviewDone] = useState(false);
  const step = me.data?.onboarding.step;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: 18, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <View>
        <Text style={[type.overline, { color: colors.accent }]}>Arcadia Sound</Text>
        <Text style={type.h3}>Artist</Text>
      </View>
      <ScreenState loading={!me.data && me.isLoading} error={me.isError ? errorText(me.error) : null} onRetry={() => { void me.refetch(); }}>
        {me.data && (previewDone || step === 'done') ? <Done name={me.data.name} /> : null}
        {me.data && !previewDone && step === 'connect' ? <Connect onContinue={() => setPreviewDone(true)} /> : null}
        {me.data && !previewDone && step !== 'connect' && step !== 'done' ? (
          <Profile initial={{ genre: me.data.genre ?? '', basedIn: me.data.basedIn ?? '', bio: me.data.bio ?? '', manager: me.data.manager }} />
        ) : null}
      </ScreenState>
    </ScrollView>
  );
}

function Profile({ initial }: { initial: { genre: string; basedIn: string; bio: string; manager: string | null } }) {
  const api = useApi();
  const qc = useQueryClient();
  const [genre, setGenre] = useState(initial.genre);
  const [basedIn, setBasedIn] = useState(initial.basedIn);
  const [bio, setBio] = useState(initial.bio);
  const save = useMutation({
    mutationFn: () => api.artist.updateMe({
      ...(genre.trim() ? { genre: genre.trim() } : {}),
      ...(basedIn.trim() ? { basedIn: basedIn.trim() } : {}),
      bio: bio.trim(),
    }),
    onSuccess: (next) => { qc.setQueryData(qk.artist.me, next); },
  });
  return (
    <View style={{ gap: 12 }}>
      <Steps step={2} />
      <Text style={type.micro}>Step 2 of 4 · Profile</Text>
      <Text style={type.h2}>Check your details</Text>
      <Text style={type.caption}>These come from your manager. Change anything that is wrong.</Text>
      <Field label="Genre" value={genre} onChangeText={setGenre} />
      <Field label="Based in" value={basedIn} onChangeText={setBasedIn} />
      <Field label="Manager" value={initial.manager ?? 'Your manager'} editable={false} />
      <Field label="Short bio" value={bio} onChangeText={setBio} multiline maxLength={240} />
      <Text style={type.micro}>{bio.trim().length} / 240</Text>
      {save.isError ? <Text style={[type.caption, { color: colors.danger }]}>{errorText(save.error)}</Text> : null}
      <Button label={save.isPending ? 'Saving…' : 'Save and continue'} disabled={save.isPending} onPress={() => save.mutate()} />
    </View>
  );
}

function Connect({ onContinue }: { onContinue: () => void }) {
  const { me } = useEntry('onboarding');
  const api = useApi();
  const qc = useQueryClient();
  const connect = useMutation({
    mutationFn: (platform: Platform) => api.artist.connect(platform),
    onSuccess: (next) => { qc.setQueryData(qk.artist.me, next); },
  });
  const platforms = me.data?.platforms ?? [];
  return (
    <View style={{ gap: 12 }}>
      <Steps step={3} />
      <Text style={type.micro}>Step 3 of 4 · Connect</Text>
      <Text style={type.h2}>Connect your numbers</Text>
      <Text style={type.caption}>Nothing is posted. Spotify for Artists is the one your manager is waiting on. Apple Music is optional.</Text>
      {platforms.map((item) => {
        const youtubeFound = item.platform === 'youtube' && item.handle ? `We found ${item.handle}` : null;
        const status = item.status === 'connected' ? 'Connected' : item.status === 'automatic' ? 'Automatic' : 'Not connected';
        return (
          <Card key={item.platform}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={type.smallStrong}>{item.label}</Text>
              <Text style={[type.micro, { color: item.status === 'not_connected' ? colors.muted : colors.good }]}>{status}</Text>
            </View>
            <Text style={type.caption}>{youtubeFound ?? item.description}</Text>
            {item.platform === 'apple_music_for_artists' ? <Text style={type.micro}>Optional</Text> : null}
            {item.status === 'not_connected' ? (
              <Button
                label={connect.isPending && connect.variables === item.platform ? 'Connecting…' : 'Connect'}
                disabled={connect.isPending}
                onPress={() => connect.mutate(item.platform)}
              />
            ) : null}
          </Card>
        );
      })}
      {connect.isError ? <Text style={[type.caption, { color: colors.danger }]}>{errorText(connect.error)}</Text> : null}
      <Button label="Continue" onPress={onContinue} />
    </View>
  );
}

function Done({ name }: { name: string }) {
  const api = useApi();
  const qc = useQueryClient();
  const finish = useMutation({
    mutationFn: () => api.artist.completeOnboarding(),
    onSuccess: (next) => { qc.setQueryData(qk.artist.me, next); },
  });
  return (
    <View style={{ gap: 12, flex: 1 }}>
      <Steps step={4} />
      <Text style={type.micro}>Step 4 of 4 · Done</Text>
      <Text style={type.h1}>You're in, {name.split(' ')[0]}</Text>
      <Text style={type.body}>Your shows, numbers, news and clips will show up here. Your manager handles the Fan app page.</Text>
      {finish.isError ? <Text style={[type.caption, { color: colors.danger }]}>{errorText(finish.error)}</Text> : null}
      <View style={{ flex: 1, minHeight: 24 }} />
      <Button label={finish.isPending ? 'Opening…' : 'Go to your home'} disabled={finish.isPending} onPress={() => finish.mutate()} />
    </View>
  );
}
