import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { qk } from '@client/query-keys';
import { colors } from '@ui/tokens';
import { api } from '../lib/api';
import { initials, plural } from '@shared/format';
import { useSession } from '../lib/session';
import { Card } from '../ui/Card';
import { CityPicker } from '../ui/CityPicker';
import { ProgressBar, Toggle } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { Screen } from '../ui/Screen';
import { SettingsRow } from '../ui/SettingsRow';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';

const NEXT_AT: Record<string, number> = { Silver: 200, Gold: 500 };

/** Profile (15:521). City alerts, payment methods and help are not in the API: City and Notifications stand in. */
export function ProfileScreen() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { user, setUser, signOut } = useSession();
  const loyalty = useQuery({ queryKey: qk.fan.loyalty, queryFn: api.fan.loyalty });
  const artists = useQuery({ queryKey: qk.fan.artists, queryFn: api.fan.artists });
  const events = useQuery({ queryKey: qk.fan.events({}), queryFn: () => api.fan.events({}) });
  // The reference selfie for face matching: shown as the profile picture, tap to replace it.
  const footage = useQuery({ queryKey: qk.footage.mine, queryFn: api.footage.mine, enabled: Boolean(user?.hasFacePhoto) });
  const update = useMutation({
    mutationFn: api.updateMe,
    onSuccess: (u) => {
      setUser(u);
      void qc.invalidateQueries({ queryKey: qk.fan.home });
    },
  });
  if (!user) return null;
  const l = loyalty.data;
  const goal = l?.nextTier ? NEXT_AT[l.nextTier] : null;
  const following = artists.data?.filter((a) => a.following).length;

  return (
    <Screen nav="Profile" gap={16} footer={
      <Pressable accessibilityRole="button" onPress={() => void signOut()} style={s.logout}><Text variant="smallStrong" tone="muted" align="center">Log out</Text></Pressable>
    }>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={footage.data?.facePhotoUrl ? 'Change your photo' : 'Add your photo'} onPress={() => nav.navigate('PhotoOptIn')} style={s.avatar}>
          <Tile label={initials(user.displayName)} round={64} image={footage.data?.facePhotoUrl ?? null} />
          <View style={s.edit}><Text variant="micro">{footage.data?.facePhotoUrl ? 'Edit' : 'Add'}</Text></View>
        </Pressable>
        <View style={s.flex}>
          <Text variant="h2">{user.displayName}</Text>
          <Text variant="small" tone="muted">{[user.tier ? `${user.tier} fan` : null, user.city].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <Card tone="purple" onPress={() => nav.navigate('Loyalty')} style={s.loyalty} accessibilityLabel="Loyalty">
        <View style={s.row}>
          <Icon name="star-purple" />
          <Text variant="bodyStrong" style={s.flex}>{l ? `${l.tier} · ${l.points} points` : `${user.tier ?? 'Fan'} · ${user.points ?? 0} points`}</Text>
          <Icon name="chevron" />
        </View>
        {l ? <ProgressBar value={goal ? (l.points / goal) * 100 : 100} /> : null}
        {l ? <Text variant="caption" tone="purple">{l.nextTier && l.toNext != null ? `${l.toNext} points to ${l.nextTier}` : 'Top tier'}</Text> : null}
      </Card>
      <SettingsRow label="Following" value={following != null ? plural(following, 'artist') : null} onPress={() => nav.navigate('Following')} />
      <SettingsRow label="Notifications" value={null} onPress={() => nav.navigate('Inbox')} />
      <SettingsRow label="Push offers to this phone" right={<Toggle label="Push offers" value={Boolean(user.pushOptIn)} onChange={(v) => update.mutate({ pushOptIn: v })} />} />
      <View style={s.cityRow}>
        <Text variant="body" style={s.flex}>City</Text>
        <CityPicker city={user.city ?? 'București'} cities={events.data?.cities ?? [user.city ?? 'București']} onChange={(c) => update.mutate({ city: c })} />
      </View>
      <SettingsRow label="Privacy & face data" value={user.footageOptIn ? 'On' : 'Off'} onPress={() => nav.navigate('Privacy')} />
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 64, height: 64 },
  edit: { position: 'absolute', right: -6, bottom: -4, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.bgSurface2, borderWidth: 1, borderColor: colors.borderStrong },
  loyalty: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16 },
  logout: { paddingVertical: 12 },
});
