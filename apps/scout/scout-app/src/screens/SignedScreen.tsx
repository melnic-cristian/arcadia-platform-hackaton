import { Linking, Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { SignedRow } from '@contracts/scout';
import { dayMonthYear, errorText, inviteText, metaLine, signedSub } from '@shared/copy';
import { useToast } from '../lib/api';
import { useEntry } from '../lib/guard';
import { useScoutAction } from '../lib/actions';
import { Icon } from '../ui/icons';
import { QR } from '../ui/QR';
import { Shell } from '../ui/shell';
import { colors } from '../ui/tokens';
import { Avatar, Card, EmptyCard, Overline, PageHead, ScreenState, styles, type } from '../ui/ui';

export function SignedScreen() {
  const { api } = useEntry('app');
  const list = useQuery({ queryKey: qk.scout.signed, queryFn: () => api.scout.signed() });
  const rows = list.data ?? [];
  const latest = rows.find((r) => r.invite && r.invite.status !== 'accepted') ?? null;

  return (
    <Shell>
      <PageHead title="Signed" sub="Artists signed through the scout app" demo />
      <ScreenState loading={list.isPending} error={list.isError ? errorText(list.error) : null} onRetry={() => { void list.refetch(); }}>
        {latest ? <Hero row={latest} /> : null}
        {rows.length ? (
          <View style={{ gap: 8 }}>
            <Overline>Signed this year</Overline>
            <Card style={{ gap: 0, padding: 0 }}>
              {rows.map((r, i) => (
                <View key={r.prospectId} style={[styles.row, { padding: 14, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }]}>
                  <Avatar initials={r.initials} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.smallStrong}>{r.pseudonym}</Text>
                    <Text style={type.micro}>{metaLine(r)}{r.scoreAtSigning != null ? ` · score ${r.scoreAtSigning} at signing` : ''}</Text>
                  </View>
                  <Text style={[type.caption, { color: colors.text }]}>{dayMonthYear(r.signedAt)}</Text>
                </View>
              ))}
            </Card>
          </View>
        ) : (
          <EmptyCard title="No signings yet" body="When you mark an artist as signed in the pipeline, they show up here with their Artist app invite." />
        )}
      </ScreenState>
    </Shell>
  );
}

function Status({ done, title, body, children }: { done: boolean; title: string; body: string; children?: React.ReactNode }) {
  return (
    <View style={[styles.sub, { flex: 1, minWidth: 220 }]}>
      <View style={styles.row}>
        <Icon name={done ? 'check' : 'clock'} color={done ? colors.good : colors.muted} size={14} />
        <Text style={type.smallStrong}>{title}</Text>
      </View>
      <Text style={type.caption}>{body}</Text>
      {children}
    </View>
  );
}

/** Figma 35:1652: the newest signing, its roster entry, the Artist app invite (link + QR) and streaming status. */
function Hero({ row }: { row: SignedRow }) {
  const toast = useToast();
  const resend = useScoutAction((a, _: void) => a.scout.resendInvite(row.prospectId), () => toast('Invite sent again.'));
  const url = row.invite?.inviteUrl ?? null;
  return (
    <Card>
      <View style={[styles.row, { gap: 12 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" color={colors.onAccent} size={22} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.h2}>{row.pseudonym} is on the roster</Text>
          <Text style={type.caption}>{signedSub(row)}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Status done title="Management roster" body={`Added · visible to Andrei P. · ${row.onboardingDone} of 6 onboarding steps done`} />
        <Status done={row.invite?.status === 'accepted'} title="Artist app invite" body={inviteText(row)}>
          {row.invite?.status !== 'accepted' ? (
            <Pressable disabled={resend.isPending} onPress={() => resend.mutate()}>
              <Text style={[type.caption, { color: colors.accent }]}>{resend.isPending ? 'Sending…' : 'Resend invite'}</Text>
            </Pressable>
          ) : null}
        </Status>
        <Status done={row.streamingData === 'connected'} title="Streaming data" body={row.streamingData === 'connected' ? 'Connected' : 'Waiting for the artist to connect Spotify for Artists'} />
      </View>
      {url ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <QR value={url} />
          <View style={{ flex: 1, minWidth: 200, gap: 8 }}>
            <Text style={type.smallStrong}>Open the invite on the artist's phone</Text>
            <Text style={type.caption}>Scan the code or share the link. It opens the Artist app onboarding.</Text>
            <Pressable onPress={() => { void Linking.openURL(url); }}>
              <Text style={[type.caption, { color: colors.accent }]} selectable>{url}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </Card>
  );
}
