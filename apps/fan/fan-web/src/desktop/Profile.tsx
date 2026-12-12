import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { qk } from '@client/query-keys';
import type { Loyalty } from '@contracts/fan';
import { colors, fanType, radius } from '@ui/tokens';
import { api } from '../lib/api';
import { dayShort, initials, plural } from '@shared/format';
import { useSession } from '../lib/session';
import type { IconName } from '../assets/icons';
import { Button } from '../ui/Button';
import { CityPicker } from '../ui/CityPicker';
import { Toggle } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { ErrorState, Skeleton } from '../ui/States';
import { Text } from '../ui/Text';
import { Tile } from '../ui/Tile';
import { DesktopShell, Panel, TwoColumns } from './Shell';

/** Progress along the tier scale, each step the same width (as in the design). */
function tierProgress(l: Loyalty): number {
  const t = l.tiers;
  if (t.length < 2) return 100;
  for (let i = 0; i < t.length - 1; i++) {
    if (l.points < t[i + 1].from) return ((i + (l.points - t[i].from) / (t[i + 1].from - t[i].from)) / (t.length - 1)) * 100;
  }
  return 100;
}

/**
 * Profile · desktop (78:1059). Tiers are the API's (Fan 0, Silver 200, Gold 500). Not in the API, so not shown:
 * "Fan since", city alerts, language, payment methods, download data and changing e-mail or password.
 */
export function ProfileDesktop() {
  const nav = useNavigation();
  const qc = useQueryClient();
  const { user, setUser, signOut } = useSession();
  const loyalty = useQuery({ queryKey: qk.fan.loyalty, queryFn: api.fan.loyalty });
  const artists = useQuery({ queryKey: qk.fan.artists, queryFn: api.fan.artists });
  const events = useQuery({ queryKey: qk.fan.events({}), queryFn: () => api.fan.events({}) });
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const update = useMutation({
    mutationFn: api.updateMe,
    onSuccess: (u) => {
      setUser(u);
      setEditing(false);
      void qc.invalidateQueries({ queryKey: qk.fan.home });
    },
  });
  if (!user) return null;
  const l = loyalty.data;
  const following = artists.data?.filter((a) => a.following).length;
  const startEdit = () => { setName(user.displayName.split(' ')[0] ?? ''); setEditing(true); };

  return (
    <DesktopShell nav="Profile" title="Profile" subtitle="Your account, loyalty and privacy">
      <TwoColumns rail={
        <>
          <Group title="Alerts">
            <Row icon="d-pin-20" label="Your city" sub="Shows here come first on Home"
              right={<CityPicker city={user.city ?? 'București'} cities={events.data?.cities.length ? events.data.cities : [user.city ?? 'București']} onChange={(c) => update.mutate({ city: c })} />} />
            <Row icon="bell" label="Push notifications" sub="Offers, presales, moments"
              right={<Toggle label="Push notifications" value={Boolean(user.pushOptIn)} onChange={(v) => update.mutate({ pushOptIn: v })} />} />
            <Row icon="d-users-accent" label="Artists you follow" sub={following != null ? plural(following, 'artist') : ' '} onPress={() => nav.navigate('Following')} />
          </Group>
          <Group title="Privacy">
            <Row icon="d-shield-20" label="Face matching for moments" sub={user.footageOptIn ? 'On · only shows you have tickets for' : 'Off'} onPress={() => nav.navigate('Privacy')} />
          </Group>
          <Group title="Account">
            <Row icon="d-lock-20" label="E-mail" sub={user.email} />
          </Group>
          <Pressable accessibilityRole="button" onPress={() => void signOut()} style={s.logout}>
            <Icon name="d-logout" /><Text variant="smallStrong" tone="danger">Log out</Text>
          </Pressable>
        </>
      }>
        <Panel style={s.card}>
          <View style={s.avatar}><Text variant="h3" tone="accent">{initials(user.displayName)}</Text></View>
          {editing ? (
            <View style={s.flex}>
              <Text variant="caption" tone="muted">First name</Text>
              <TextInput value={name} onChangeText={setName} autoFocus maxLength={60} style={s.input} accessibilityLabel="First name"
                onSubmitEditing={() => name.trim() && update.mutate({ firstName: name.trim() })} />
            </View>
          ) : (
            <View style={s.flex}>
              <Text variant="h2">{user.displayName}</Text>
              <Text variant="small" tone="muted">{[`${user.tier ?? 'Fan'} fan`, user.city].filter(Boolean).join(' · ')}</Text>
            </View>
          )}
          {editing ? (
            <View style={s.editBtns}>
              <Button label="Cancel" kind="ghost" style={s.btn} onPress={() => setEditing(false)} />
              <Button label="Save" style={s.btn} disabled={!name.trim()} loading={update.isPending} onPress={() => update.mutate({ firstName: name.trim() })} />
            </View>
          ) : <Button label="Edit profile" kind="secondary" style={s.btn} onPress={startEdit} />}
        </Panel>
        {update.isError ? <Text variant="small" tone="danger">{update.error instanceof Error ? update.error.message : 'Could not save.'}</Text> : null}
        {loyalty.isPending ? <Skeleton rows={2} height={120} /> : loyalty.isError || !l ? <ErrorState error={loyalty.error} onRetry={() => loyalty.refetch()} /> : (
          <>
            <Pressable accessibilityRole="link" accessibilityLabel="Loyalty details" onPress={() => nav.navigate('Loyalty')} style={s.loyalty}>
              <View style={s.loyaltyHead}>
                <View style={s.flex}>
                  <Text variant="overline" tone="accent">Loyalty</Text>
                  <Text variant="h1">{l.tier} · {l.points} points</Text>
                </View>
                <Icon name="d-star-36" />
              </View>
              <View style={s.track}><View style={[s.fill, { width: `${tierProgress(l)}%` }]} /></View>
              <View style={s.marks}>
                {l.tiers.map((t, i) => (
                  <View key={t.name} style={[s.mark, i === 0 ? s.left : i === l.tiers.length - 1 ? s.right : s.mid]}>
                    <Text variant="smallStrong">{t.name}</Text>
                    <Text variant="caption" tone="muted">{t.from} pts</Text>
                  </View>
                ))}
              </View>
              <Text variant="small">
                {l.nextTier && l.toNext != null ? `${l.toNext} more points to ${l.nextTier}${l.nextPerks.length ? `: ${l.nextPerks.join(', ').replace(/^./, (c) => c.toLowerCase())}` : ''}.` : 'You are at the top tier.'}
              </Text>
            </Pressable>
            <Panel>
              <Text variant="h3">Points history</Text>
              {l.history.length ? l.history.map((h) => (
                <View key={h.id} style={s.hist}>
                  <View style={s.flex}>
                    <Text variant="smallStrong">{h.label}</Text>
                    <Text variant="caption" tone="muted">{[h.detail, dayShort(h.at)].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Text variant="smallStrong" tone="accent">{h.points > 0 ? '+' : ''}{h.points}</Text>
                </View>
              )) : <Text variant="small" tone="muted">No points yet. {l.howToEarn.map((h) => `${h.label}: +${h.points}`).join(' · ')}</Text>}
            </Panel>
          </>
        )}
      </TwoColumns>
    </DesktopShell>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <Panel style={s.group}><Text variant="overline" tone="muted">{title}</Text>{children}</Panel>;
}

function Row({ icon, label, sub, right, onPress }: { icon: IconName; label: string; sub?: string; right?: React.ReactNode; onPress?: () => void }) {
  const body = (
    <>
      <Icon name={icon} size={20} />
      <View style={s.flex}>
        <Text variant="smallStrong">{label}</Text>
        {sub ? <Text variant="caption" tone="muted" numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="d-right" /> : null)}
    </>
  );
  return onPress ? <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={s.row}>{body}</Pressable> : <View style={s.row}>{body}</View>;
}

const s = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  input: { ...fanType.body, color: colors.textPrimary, height: 44, borderRadius: radius.input, backgroundColor: colors.bgSurface2, paddingHorizontal: 12, outlineStyle: 'none' } as object,
  editBtns: { flexDirection: 'row', gap: 8 },
  btn: { alignSelf: 'auto', paddingHorizontal: 22, height: 46 },
  loyalty: { gap: 14, padding: 18, borderRadius: 18, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  loyaltyHead: { flexDirection: 'row', alignItems: 'flex-start' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.bgBase, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  marks: { flexDirection: 'row', justifyContent: 'space-between' },
  mark: { gap: 2 },
  left: { alignItems: 'flex-start' },
  mid: { alignItems: 'center' },
  right: { alignItems: 'flex-end' },
  hist: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  group: { gap: 6, paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  logout: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 4 },
});
