import { useNavigation } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { api } from '../lib/api';
import { initials } from '@shared/format';
import { useSession } from '../lib/session';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Toggle } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { Screen } from '../ui/Screen';
import { SettingsRow } from '../ui/SettingsRow';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';

const POINTS = [
  'We only scan official footage from shows you had a ticket for.',
  'Faces that are not yours are discarded straight away, never stored.',
  'Your photo is stored in the EU. You can delete it any time.',
];

function confirm(title: string, body: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) => Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: 'Delete', style: 'destructive', onPress: () => resolve(true) },
  ]));
}

/** Privacy & face data (15:744): on/off, replace photo, delete everything. */
export function PrivacyScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { user, refreshUser } = useSession();
  const [done, setDone] = useState<string | null>(null);
  const after = async (msg: string) => {
    await refreshUser().catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ['footage'] });
    setDone(msg);
  };
  const consent = useMutation({
    mutationFn: (on: boolean) => api.footage.setConsent(on),
    onSuccess: (r) => void after(r.optIn ? 'Face matching is on. Add a photo to start.' : 'Face matching is off. Your photo and moments were deleted.'),
  });
  const erase = useMutation({ mutationFn: () => api.footage.deleteFace(), onSuccess: () => void after('Your face data was deleted.') });
  const on = Boolean(user?.footageOptIn);

  return (
    <Screen nav="Profile" gap={16} footer={
      <Button label="Delete my face data" kind="danger" icon="trash" loading={erase.isPending} disabled={!user?.hasFacePhoto && !on}
        onPress={async () => { if (await confirm('Delete your face data?', 'Your photo, its matches and your moments are deleted. This cannot be undone.')) erase.mutate(); }} />
    }>
      <AppBar title="Privacy & face data" />
      <Card style={s.row}>
        <Tile label={initials(user?.displayName ?? 'You')} round={56} />
        <View style={s.flex}>
          <Text variant="bodyStrong">{on ? 'Face matching is on' : 'Face matching is off'}</Text>
          <Text variant="caption" tone="muted">{on ? (user?.hasFacePhoto ? 'Used only to find your moments' : 'Add a photo to find your moments') : 'Turn it on to get your moments'}</Text>
        </View>
        <Toggle label="Face matching" value={on} disabled={consent.isPending}
          onChange={async (v) => { if (v || (await confirm('Turn off face matching?', 'Your photo, its matches and your moments are deleted.'))) consent.mutate(v); }} />
      </Card>
      <Card tone="purple" style={s.points}>
        {POINTS.map((p) => <View key={p} style={s.point}><Icon name="lock-purple" /><Text variant="small" style={s.flex}>{p}</Text></View>)}
      </Card>
      <SettingsRow label={user?.hasFacePhoto ? 'Replace my photo' : 'Add my photo'} onPress={() => nav.navigate('PhotoOptIn')} />
      {done ? <Text variant="small" tone="accent">{done}</Text> : null}
      {consent.isError || erase.isError ? <Text variant="small" tone="danger">{((consent.error ?? erase.error) as Error).message}</Text> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  points: { gap: 10 },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
});
