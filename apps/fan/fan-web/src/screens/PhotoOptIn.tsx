import { useNavigation } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client/query-keys';
import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { colors } from '@ui/tokens';
import { api } from '../lib/api';
import { pickSelfie } from '../lib/pickSelfie';
import { useSession } from '../lib/session';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import type { IconName } from '../assets/icons';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';

const BULLETS: [IconName, string][] = [
  ['camera-accent', 'We scan official photos and videos from shows you attend.'],
  ['share-accent', 'You get your moments privately, ready to share.'],
  ['lock-accent', 'Other faces are never stored. Delete your photo any time.'],
];

/** Sign-up step 3 and Privacy → Replace my photo: opt in, then a selfie. */
export function PhotoOptInScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { user, onboarding, finishOnboarding, refreshUser } = useSession();
  // Replacing a photo: the fan already agreed, and the current one is shown until a new one is taken.
  const current = useQuery({ queryKey: qk.footage.mine, queryFn: api.footage.mine, enabled: Boolean(user?.hasFacePhoto) });
  const [agree, setAgree] = useState(Boolean(user?.footageOptIn));
  const [photo, setPhoto] = useState<string | null>(null);
  const shown = photo ?? current.data?.facePhotoUrl ?? null;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const done = () => {
    if (onboarding) {
      finishOnboarding();
      nav.reset({ index: 0, routes: [{ name: 'Tabs' }] });
    } else nav.goBack();
  };

  const take = async () => {
    if (!agree) return setMessage({ text: 'Tick the box to agree to face matching first.', ok: false });
    setMessage(null);
    const img = await pickSelfie();
    if (!img) return;
    setPhoto(img);
    setBusy(true);
    try {
      await api.footage.setConsent(true);
      const r = await api.footage.addFace(img);
      await refreshUser().catch(() => undefined);
      void qc.invalidateQueries({ queryKey: ['footage'] });
      if (r.enrolled) setMessage({ text: 'Photo added. Your moments will appear after each show.', ok: true });
      else setMessage({ text: r.problem ?? 'We could not use this photo. Try another one.', ok: false });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Could not save the photo.', ok: false });
    } finally {
      setBusy(false);
    }
  };

  const enrolled = message?.ok;
  return (
    <Screen auth={onboarding} split={onboarding} nav={onboarding ? undefined : 'Profile'} footer={<>
      {enrolled ? <Button label={onboarding ? 'Go to the app' : 'Done'} onPress={done} /> : <Button label={photo ? 'Try another photo' : current.data?.facePhotoUrl ? 'Replace photo' : 'Take a selfie'} onPress={take} loading={busy} />}
      {!enrolled ? <Button label={onboarding ? 'Skip for now' : 'Cancel'} kind="ghost" onPress={done} /> : null}
    </>}>
      <AppBar title="Find yourself in every show" subtitle={onboarding ? 'Step 3 of 3 · optional' : null} onBack={onboarding ? () => nav.goBack() : undefined} />
      <Text variant="body" tone="muted">Add a photo of your face and we will send you every photo and clip you appear in after each show.</Text>
      <View style={s.avatarRow}>
        <View style={s.avatar}>
          {shown ? <Image source={{ uri: shown }} style={s.img} accessibilityLabel="Your photo" /> : <Text variant="micro" tone="subtle">Your photo</Text>}
        </View>
      </View>
      {BULLETS.map(([icon, text]) => (
        <View key={text} style={s.bullet}><Icon name={icon} /><Text variant="body" style={s.flex}>{text}</Text></View>
      ))}
      <Checkbox value={agree} onChange={setAgree} label="I agree to face matching for my moments." />
      {message ? <Text variant="small" tone={message.ok ? 'accent' : 'danger'}>{message.text}</Text> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  avatarRow: { alignItems: 'center' },
  avatar: { width: 150, height: 150, borderRadius: 75, backgroundColor: colors.bgSurface2, borderWidth: 2, borderColor: colors.borderStrong, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  img: { width: 150, height: 150 },
  bullet: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
