import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, metaLine, scoreText } from '@shared/copy';
import { useEntry } from '../lib/guard';
import { compareStore } from '../lib/actions';
import type { Nav, RootParamList } from '../nav';
import { Icon } from '../ui/icons';
import { Shell } from '../ui/shell';
import { colors } from '../ui/tokens';
import { AiTag, Avatar, Bullets, Card, Chip, EmptyCard, PageHead, ScoreBox, ScreenState, styles, type } from '../ui/ui';

/** Rows where a higher number is the stronger signal; the leader is shown in lime. */
const NUMERIC = new Set(['Scout score', 'Spotify monthly listeners', 'Follower growth 30 d / 90 d', 'Follower growth · 30 d / 90 d', 'YouTube subscribers 30 d', 'YouTube subscribers · 30 d', 'Releases in 6 months', 'Engagement (likes per view)', 'Short-video sound uses', 'Platforms growing at once']);

function lead(value: string | null): number | null {
  if (!value) return null;
  const m = value.replace(/,/g, '').match(/[-+−]?\d+(\.\d+)?\s*([KM])?/);
  if (!m) return null;
  const n = Number(m[0].replace('−', '-').replace(/[KM]/, '').trim());
  return m[2] === 'M' ? n * 1_000_000 : m[2] === 'K' ? n * 1000 : n;
}

const LABEL_W = 150;
const COL_W = 130;

export function CompareScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const param = useRoute<RouteProp<RootParamList, 'Compare'>>().params?.ids;
  const [ids, setIdsState] = useState<string[]>(() => (param ? param.split(',').filter(Boolean) : compareStore.get()).slice(0, compareStore.max));
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (param) setIdsState(param.split(',').filter(Boolean).slice(0, compareStore.max));
  }, [param]);
  const setIds = (next: string[]) => { compareStore.set(next); setIdsState(next); };

  const data = useQuery({ queryKey: qk.scout.compare(ids), queryFn: () => api.scout.compare(ids), enabled: ids.length > 0, placeholderData: keepPreviousData });
  const prospects = data.data?.prospects ?? [];

  return (
    <Shell>
      <PageHead title="Compare" sub="Same signals, side by side · last 30 days" demo={prospects.some((p) => p.demo)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {prospects.map((p) => <Chip key={p.id} label={p.pseudonym} on onPress={() => nav.navigate('Profile', { id: p.id })} onRemove={() => setIds(ids.filter((x) => x !== p.id))} />)}
        {ids.length < compareStore.max ? <Chip label="Add artist" icon="plus" on={adding} onPress={() => setAdding((a) => !a)} /> : null}
      </View>
      {adding ? <AddToCompare exclude={ids} onPick={(id) => { setIds([...ids, id]); setAdding(false); }} /> : null}
      {ids.length === 0 ? (
        <EmptyCard title="Pick artists to compare" body="Add two to four artists. Use Add to compare on a profile, or add them here." />
      ) : (
        <ScreenState loading={data.isPending} error={data.isError ? errorText(data.error) : null} onRetry={() => { void data.refetch(); }}>
          {data.data ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface }}>
                  <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <Text style={[type.overline, { width: LABEL_W, padding: 12 }]}>Signal</Text>
                    {prospects.map((p) => (
                      <Pressable key={p.id} onPress={() => nav.navigate('Profile', { id: p.id })} style={[styles.row, { width: COL_W, padding: 12 }]}>
                        <Avatar initials={p.initials} size={28} />
                        <Text style={[type.smallStrong, { flex: 1 }]} numberOfLines={1}>{p.pseudonym}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {data.data.rows.map((r, ri) => {
                    const nums = r.values.map(lead);
                    const best = NUMERIC.has(r.signal) && prospects.length > 1 ? Math.max(...nums.filter((n): n is number => n != null)) : null;
                    return (
                      <View key={r.signal} style={{ flexDirection: 'row', borderTopWidth: ri ? 1 : 0, borderTopColor: colors.border }}>
                        <Text style={[type.caption, { width: LABEL_W, padding: 12 }]}>{r.signal}</Text>
                        {r.values.map((v, i) => {
                          const top = best != null && nums[i] === best;
                          return <Text key={`${r.signal}-${prospects[i]?.id ?? i}`} style={[type.small, { width: COL_W, padding: 12, color: top ? colors.accent : colors.text, fontWeight: top ? '600' : '400' }]}>{v ?? '—'}</Text>;
                        })}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
              {data.data.standsOut.bullets.length ? (
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={type.smallStrong}>What stands out</Text>
                    {data.data.standsOut.ai ? <AiTag /> : <Text style={type.micro}>{data.data.standsOut.label}</Text>}
                  </View>
                  <Bullets items={data.data.standsOut.bullets} />
                </Card>
              ) : null}
            </>
          ) : null}
        </ScreenState>
      )}
    </Shell>
  );
}

/** Figma 45:2466: search the tracked artists and add one column. */
function AddToCompare({ exclude, onPick }: { exclude: string[]; onPick: (id: string) => void }) {
  const { api } = useEntry('app');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const top = useQuery({ queryKey: qk.scout.discover({ sort: 'score' }), queryFn: () => api.scout.discover({ sort: 'score' }), enabled: q.length < 2 });
  const search = useQuery({ queryKey: qk.scout.search(q), queryFn: () => api.scout.search(q), enabled: q.length >= 2 });
  const rows = (q.length >= 2 ? search.data : top.data?.items)?.filter((r) => !exclude.includes(r.id)).slice(0, 6);
  const loading = q.length >= 2 ? search.isPending : top.isPending;

  return (
    <Card>
      <Text style={type.smallStrong}>Add an artist to compare</Text>
      <View style={[styles.row, styles.input, { paddingVertical: 0, height: 44 }]}>
        <Icon name="search" color={colors.subtle} size={16} />
        <TextInput autoFocus value={text} onChangeText={setText} placeholder="Search tracked artists" placeholderTextColor={colors.subtle} autoCorrect={false} style={{ flex: 1, color: colors.text, fontFamily: 'Inter', fontSize: 13 }} />
      </View>
      {loading ? <View style={styles.bone} /> : null}
      {rows?.length === 0 ? <Text style={type.caption}>No artist matches.</Text> : null}
      {rows?.map((r) => (
        <Pressable key={r.id} onPress={() => onPick(r.id)} style={[styles.row, { paddingVertical: 6, gap: 12 }]}>
          <Avatar initials={r.initials} size={32} />
          <View style={{ flex: 1 }}>
            <Text style={type.smallStrong}>{r.pseudonym}</Text>
            <Text style={type.micro}>{metaLine(r)}</Text>
          </View>
          <ScoreBox score={scoreText(r.score)} />
        </Pressable>
      ))}
    </Card>
  );
}
