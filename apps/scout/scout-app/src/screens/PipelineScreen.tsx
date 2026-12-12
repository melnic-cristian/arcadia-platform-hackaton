import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { Stage } from '@contracts/scout';
import { confidenceText, contactIcon, dayMonth, errorText, metaLine, MOVABLE_STAGES, scoreText, STAGE_LABEL } from '@shared/copy';
import { useEntry } from '../lib/guard';
import { useScoutAction } from '../lib/actions';
import type { Nav, RootParamList } from '../nav';
import { Icon } from '../ui/icons';
import { PipelineCard } from '../ui/rows';
import { Shell, useLayout } from '../ui/shell';
import { colors } from '../ui/tokens';
import { Avatar, Button, EmptyCard, Overline, PageHead, ScreenState, SheetScreen, styles, type } from '../ui/ui';

const COLUMNS: Stage[] = ['discovered', 'contacted', 'negotiating', 'signed'];

export function PipelineScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const [picked, setPicked] = useState<Stage | null>(null);
  const board = useQuery({ queryKey: qk.scout.pipeline, queryFn: () => api.scout.pipeline() });
  const columns = COLUMNS.map((stage) => ({ stage, cards: board.data?.columns.find((c) => c.stage === stage)?.cards ?? [] }));
  const active = picked ?? columns.find((c) => c.cards.length && c.stage !== 'signed')?.stage ?? 'discovered';
  const order = [active, ...COLUMNS.filter((s) => s !== active)];

  return (
    <Shell>
      <PageHead
        title="Pipeline"
        sub={board.data ? `${board.data.total} ${board.data.total === 1 ? 'artist' : 'artists'}` : null}
        demo={columns.some((c) => c.cards.some((x) => x.demo))}
        right={<Button small tone="secondary" icon="plus" label={desktop ? 'Add artist' : 'Add'} onPress={() => nav.navigate('AddArtist')} />}
      />
      <ScreenState loading={board.isPending} error={board.isError ? errorText(board.error) : null} onRetry={() => { void board.refetch(); }}>
        {board.data?.total === 0 ? <EmptyCard title="The pipeline is empty" body="Add an artist from Discover or paste a profile link to start a card." /> : desktop ? (
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            {columns.map((c) => (
              <View key={c.stage} style={{ flex: 1, gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.nav }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[type.smallStrong, c.stage === 'signed' ? { color: colors.good } : null]}>{STAGE_LABEL[c.stage]}</Text>
                  <Text style={type.micro}>{c.cards.length}</Text>
                </View>
                {c.cards.map((card) => <PipelineCard key={card.id} card={card} onPress={() => nav.navigate('Card', { id: card.id })} />)}
              </View>
            ))}
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {columns.map((c) => (
                <Pressable key={c.stage} onPress={() => setPicked(c.stage)} style={{ borderWidth: 1, borderColor: active === c.stage ? colors.accent : colors.borderStrong, backgroundColor: active === c.stage ? colors.accentSoft : 'transparent', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 }}>
                  <Text style={[type.caption, { color: active === c.stage ? colors.accent : colors.text }]}>{STAGE_LABEL[c.stage]} {c.cards.length}</Text>
                </Pressable>
              ))}
            </View>
            {order.map((stage, i) => {
              const cards = columns.find((c) => c.stage === stage)!.cards;
              if (!cards.length) return i === 0 ? <Text key={stage} style={type.caption}>No artists in {STAGE_LABEL[stage]}.</Text> : null;
              return (
                <View key={stage} style={{ gap: 8 }}>
                  {i > 0 ? <Overline>{STAGE_LABEL[stage]}</Overline> : null}
                  {cards.map((card) => <PipelineCard key={card.id} card={card} onPress={() => nav.navigate('Card', { id: card.id })} />)}
                </View>
              );
            })}
          </>
        )}
      </ScreenState>
    </Shell>
  );
}

/** Figma 38:1850. Stage, the scout's log, a note, likely contacts and the outreach record. */
export function CardScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const { id } = useRoute<RouteProp<RootParamList, 'Card'>>().params;
  const detail = useQuery({ queryKey: qk.scout.card(id), queryFn: () => api.scout.card(id) });
  const [note, setNote] = useState('');
  const setStage = useScoutAction((a, stage: (typeof MOVABLE_STAGES)[number] | null) => a.scout.setStage(id, { stage }), (_, stage) => { if (!stage) nav.goBack(); });
  const addNote = useScoutAction((a, text: string) => a.scout.addNote(id, { note: text }), () => setNote(''));
  const card = detail.data?.card;
  const signed = card?.stage === 'signed';

  return (
    <SheetScreen
      title={card?.pseudonym ?? 'Artist'}
      sub={card ? [metaLine(card), card.score != null && !signed ? `score ${scoreText(card.score)}` : null].filter(Boolean).join(' · ') : null}
      left={card ? <Avatar initials={card.initials} size={40} /> : null}
      onClose={() => nav.goBack()}
      footer={card ? (
        <>
          <Button tone="secondary" label="Open profile" style={{ flex: 1 }} onPress={() => { nav.goBack(); nav.navigate('Profile', { id }); }} />
          {signed
            ? <Button label="Open in Signed" style={{ flex: 1 }} onPress={() => { nav.goBack(); nav.navigate('Signed'); }} />
            : <Button icon="check" label="Mark as signed" style={{ flex: 1 }} onPress={() => nav.navigate('Sign', { id })} />}
        </>
      ) : null}
    >
      <ScreenState loading={detail.isPending} error={detail.isError ? errorText(detail.error) : null} onRetry={() => { void detail.refetch(); }}>
        {card && detail.data ? (
          <>
            <View style={{ gap: 8 }}>
              <Overline>Stage</Overline>
              <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg }}>
                {[...MOVABLE_STAGES, 'signed' as const].map((s) => {
                  const on = card.stage === s;
                  return (
                    <Pressable
                      key={s}
                      disabled={signed || setStage.isPending}
                      onPress={() => (s === 'signed' ? nav.navigate('Sign', { id }) : !on && setStage.mutate(s))}
                      style={{ flex: 1, paddingVertical: 8, borderRadius: 7, alignItems: 'center', backgroundColor: on ? colors.accent : 'transparent' }}
                    >
                      <Text style={[type.micro, { color: on ? colors.onAccent : colors.muted, fontWeight: on ? '600' : '500' }]}>{STAGE_LABEL[s]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.sub}>
              <Overline>Your log</Overline>
              {detail.data.log.length ? detail.data.log.map((l) => (
                <View key={l.id} style={{ flexDirection: 'row', gap: 10 }}>
                  <Text style={[type.caption, { width: 48 }]}>{dayMonth(l.at)}</Text>
                  <Text style={[type.caption, { color: colors.text, flex: 1 }]}>{l.text}{l.fromDisco ? ' · from Disco' : ''}</Text>
                </View>
              )) : <Text style={type.caption}>Nothing logged yet.</Text>}
              {!signed ? (
                <View style={[styles.row, styles.input, { paddingVertical: 0, height: 44 }]}>
                  <TextInput value={note} onChangeText={setNote} placeholder="Add a note…" placeholderTextColor={colors.subtle} maxLength={1000} style={{ flex: 1, color: colors.text, fontFamily: 'Inter', fontSize: 13 }} onSubmitEditing={() => note.trim() && addNote.mutate(note.trim())} returnKeyType="done" />
                  {note.trim() ? <Pressable disabled={addNote.isPending} onPress={() => addNote.mutate(note.trim())}><Text style={[type.caption, { color: colors.accent }]}>Save</Text></Pressable> : null}
                </View>
              ) : null}
            </View>
            <View style={styles.sub}>
              <Overline>Likely contact methods</Overline>
              {detail.data.contacts.length ? detail.data.contacts.map((c) => (
                <View key={`${c.kind}-${c.display}`} style={[styles.row, { alignItems: 'flex-start' }]}>
                  <Icon name={contactIcon(c.kind)} color={colors.muted} size={16} />
                  <View style={{ flex: 1 }}>
                    <Text style={type.smallStrong} selectable>{c.display}</Text>
                    <Text style={type.micro}>{c.source} · {confidenceText(c.confidence).toLowerCase()}</Text>
                  </View>
                </View>
              )) : <Text style={type.caption}>No public contact found yet.</Text>}
              {!signed ? (
                <Pressable onPress={() => nav.navigate('Outreach', { id })} style={styles.row}>
                  <Icon name="pencil" color={colors.accent} size={12} />
                  <Text style={[type.caption, { color: colors.accent }]}>Log outreach…</Text>
                </Pressable>
              ) : null}
            </View>
            {!signed ? (
              <Pressable onPress={() => setStage.mutate(null)} disabled={setStage.isPending} style={{ alignSelf: 'center', padding: 8 }}>
                <Text style={[type.caption, { color: colors.danger }]}>Remove from pipeline</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
      </ScreenState>
    </SheetScreen>
  );
}
