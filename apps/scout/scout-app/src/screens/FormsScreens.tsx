import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { OutreachMethod } from '@contracts/scout';
import {
  DEALS, DEMO_TODAY, errorText, LABEL_MANAGERS, metaLine, MOVABLE_STAGES, OUTREACH, OUTREACH_NOTE, scoreText, stageAfterLabel, type MovableStage,
} from '@shared/copy';
import { useEntry } from '../lib/guard';
import { useScoutAction } from '../lib/actions';
import type { Nav, RootParamList } from '../nav';
import { Icon } from '../ui/icons';
import { colors } from '../ui/tokens';
import { Avatar, Button, Choice, Field, Overline, ScoreBox, ScreenState, SheetScreen, styles, type } from '../ui/ui';

/** Figma 38:1954. One call; the API writes the roster artist, the invite and the onboarding steps. */
export function SignScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const { id } = useRoute<RouteProp<RootParamList, 'Sign'>>().params;
  const detail = useQuery({ queryKey: qk.scout.card(id), queryFn: () => api.scout.card(id) });
  const [signedOn, setSignedOn] = useState(DEMO_TODAY);
  const [deal, setDeal] = useState(DEALS[0]);
  const [labelManager, setLabelManager] = useState(LABEL_MANAGERS[0]);
  const [inviteEmail, setInviteEmail] = useState('');
  const sign = useScoutAction(
    (a, _: void) => a.scout.sign(id, { signedOn, deal, labelManager, inviteEmail: inviteEmail.trim() }),
    () => { nav.popToTop(); nav.navigate('Signed'); },
  );
  const card = detail.data?.card;
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim()) && /^\d{4}-\d{2}-\d{2}$/.test(signedOn);
  const meta = card ? metaLine(card).toLowerCase() : '';

  return (
    <SheetScreen
      title={card ? `Mark ${card.pseudonym} as signed` : 'Mark as signed'}
      sub="Do this after the contract is signed. The contract itself stays outside the app."
      left={card ? <Avatar initials={card.initials} size={40} /> : null}
      onClose={() => nav.goBack()}
      footer={(
        <>
          <Button tone="secondary" label="Cancel" style={{ flex: 1 }} onPress={() => nav.goBack()} />
          <Button icon="check" label={sign.isPending ? 'Signing…' : 'Confirm signing'} style={{ flex: 2 }} disabled={!valid || sign.isPending} onPress={() => sign.mutate()} />
        </>
      )}
    >
      <Field label="Signed on (YYYY-MM-DD)" value={signedOn} onChangeText={setSignedOn} maxLength={10} />
      <Choice label="Deal" value={deal} options={DEALS.map((d) => ({ key: d, label: d }))} onChange={setDeal} />
      <Choice label="Label manager" value={labelManager} options={LABEL_MANAGERS.map((m) => ({ key: m, label: m }))} onChange={setLabelManager} />
      <Field label="Send Artist app invite to" value={inviteEmail} onChangeText={setInviteEmail} placeholder="artist@email.com" email />
      <View style={styles.sub}>
        <Overline>What happens next</Overline>
        {[
          { icon: 'check' as const, text: `Added to the Management roster${meta ? ` as ${meta}` : ''}` },
          { icon: 'check' as const, text: 'Artist app invite sent to the address above' },
          { icon: 'clock' as const, text: 'Streaming numbers start once the artist connects Spotify for Artists in the Artist app' },
          { icon: 'check' as const, text: 'Removed from Discover rankings; kept in Signed' },
        ].map((l) => (
          <View key={l.text} style={[styles.row, { alignItems: 'flex-start' }]}>
            <Icon name={l.icon} color={l.icon === 'check' ? colors.good : colors.muted} size={14} />
            <Text style={[type.caption, { color: colors.text, flex: 1 }]}>{l.text}</Text>
          </View>
        ))}
      </View>
    </SheetScreen>
  );
}

/** Figma 45:2292. A record of contact made outside the app; nothing is sent. */
export function OutreachScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const { id } = useRoute<RouteProp<RootParamList, 'Outreach'>>().params;
  const detail = useQuery({ queryKey: qk.scout.card(id), queryFn: () => api.scout.card(id) });
  const card = detail.data?.card;
  const current = card && (MOVABLE_STAGES as readonly string[]).includes(card.stage ?? '') ? (card.stage as MovableStage) : null;
  const [method, setMethod] = useState<OutreachMethod>('youtube_business_email');
  const [date, setDate] = useState(DEMO_TODAY);
  const [stageAfter, setStageAfter] = useState<MovableStage | null>(null);
  const [note, setNote] = useState('');
  const after = stageAfter ?? (current && current !== 'discovered' ? current : 'contacted');
  const save = useScoutAction((a, _: void) => a.scout.logOutreach(id, { method, date, stageAfter: after, note: note.trim() || undefined }), () => nav.goBack());

  return (
    <SheetScreen
      title={card ? `Log outreach · ${card.pseudonym}` : 'Log outreach'}
      sub={OUTREACH_NOTE}
      left={card ? <Avatar initials={card.initials} size={40} /> : null}
      onClose={() => nav.goBack()}
      footer={(
        <>
          <Button tone="secondary" label="Cancel" style={{ flex: 1 }} onPress={() => nav.goBack()} />
          <Button icon="check" label={save.isPending ? 'Saving…' : 'Save to log'} style={{ flex: 2 }} disabled={save.isPending || !/^\d{4}-\d{2}-\d{2}$/.test(date)} onPress={() => save.mutate()} />
        </>
      )}
    >
      <Choice label="How did you reach out?" value={method} options={OUTREACH} onChange={setMethod} />
      <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10} />
      <Choice label="Stage after this" value={after} options={MOVABLE_STAGES.map((s) => ({ key: s, label: stageAfterLabel(current, s) }))} onChange={setStageAfter} />
      <Field label="Note" value={note} onChangeText={setNote} multiline maxLength={1000} placeholder="What did you send, and what happens next?" />
    </SheetScreen>
  );
}

/** Figma 45:2138 flow: find a tracked artist or paste a profile link, then start them in Discovered. */
export function AddArtistScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const isLink = /^(https?:\/\/|www\.)|\.(com|ro|md|fm|me|be|ee)\//i.test(text.trim());

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const search = useQuery({ queryKey: qk.scout.search(q), queryFn: () => api.scout.search(q), enabled: q.length >= 2 && !isLink });
  const open = (id: string) => { nav.goBack(); nav.navigate('Card', { id }); };
  const add = useScoutAction((a, id: string) => a.scout.setStage(id, { stage: 'discovered' }), (_, id) => open(id));
  const track = useScoutAction((a, url: string) => a.scout.track({ url, startIn: 'discovered' }), (res) => {
    if (res.prospect && (res.status === 'tracked' || res.status === 'already_tracked')) open(res.prospect.id);
    else setMessage(res.message);
  });

  return (
    <SheetScreen title="Add artist" sub="Search the artists we track, or paste a Spotify, YouTube, Deezer or Last.fm link." onClose={() => nav.goBack()}>
      <View style={[styles.row, styles.input, { paddingVertical: 0, height: 44 }]}>
        <Icon name={isLink ? 'link' : 'search'} color={colors.subtle} size={16} />
        <TextInput autoFocus value={text} onChangeText={(v) => { setText(v); setMessage(null); }} placeholder="Artist name or profile link" placeholderTextColor={colors.subtle} autoCapitalize="none" autoCorrect={false} style={{ flex: 1, color: colors.text, fontFamily: 'Inter', fontSize: 13 }} />
      </View>
      {isLink ? <Button label={track.isPending ? 'Checking the link…' : 'Track this artist'} disabled={track.isPending} onPress={() => track.mutate(text.trim())} /> : null}
      {message ? <Text style={type.caption}>{message}</Text> : null}
      {!isLink && q.length >= 2 ? (
        <ScreenState loading={search.isPending} error={search.isError ? errorText(search.error) : null}>
          {search.data?.length === 0 ? <Text style={type.caption}>No tracked artist matches. Paste a profile link to start tracking them.</Text> : null}
          {search.data?.map((r) => (
            <View key={r.id} style={styles.row}>
              <Avatar initials={r.initials} />
              <View style={{ flex: 1 }}>
                <Text style={type.smallStrong}>{r.pseudonym}</Text>
                <Text style={type.micro}>{metaLine(r)}</Text>
              </View>
              <ScoreBox score={scoreText(r.score)} />
              {r.inPipeline ? <Text style={type.micro}>In pipeline</Text> : <Button small tone="secondary" label="Add" disabled={add.isPending} onPress={() => add.mutate(r.id)} />}
            </View>
          ))}
        </ScreenState>
      ) : null}
    </SheetScreen>
  );
}
