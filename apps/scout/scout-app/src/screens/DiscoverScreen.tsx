import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { Discover, DiscoverQuery } from '@contracts/scout';
import { errorText, MIN_SCORES, periodLabel, PERIODS, regionLabel, REGIONS } from '@shared/copy';
import { useEntry } from '../lib/guard';
import { useWatchToggle } from '../lib/actions';
import type { Nav } from '../nav';
import { Icon } from '../ui/icons';
import { ProspectRow } from '../ui/rows';
import { Shell, SignOutLink, useLayout } from '../ui/shell';
import { colors } from '../ui/tokens';
import { AiTag, Button, Card, Chip, EmptyCard, KpiTile, Overline, PageHead, ScreenState, styles, type } from '../ui/ui';

type Filters = { period: DiscoverQuery['period']; genres: string[]; regions: string[]; minScore: number; label: DiscoverQuery['label'] };
const DEFAULTS: Filters = { period: '30d', genres: [], regions: [], minScore: 0, label: 'unsigned' };

export function DiscoverScreen() {
  const { api } = useEntry('app');
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const watch = useWatchToggle();
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [panel, setPanel] = useState(false);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const query = useMemo<Partial<DiscoverQuery>>(() => ({
    period: filters.period, label: filters.label, sort: 'score', q: q || undefined,
    genres: filters.genres.length ? filters.genres.join(',') : undefined,
    regions: filters.regions.length ? filters.regions.join(',') : undefined,
    minScore: filters.minScore || undefined,
  }), [filters, q]);

  const list = useInfiniteQuery({
    queryKey: qk.scout.discover(query),
    queryFn: ({ pageParam }) => api.scout.discover({ ...query, cursor: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (last: Discover) => last.next,
    placeholderData: keepPreviousData,
  });
  const first = list.data?.pages[0];
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const count = Number(filters.period !== '30d') + Number(filters.genres.length > 0) + Number(filters.regions.length > 0) + Number(filters.minScore > 0) + Number(filters.label !== 'unsigned');
  const toggle = (key: 'genres' | 'regions', v: string) => setFilters((f) => ({ ...f, [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] }));
  const k = first?.kpis;

  return (
    <Shell>
      <PageHead title="Discover" sub="Unsigned · ranked by momentum" demo={first?.demoData ?? true} />
      <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 0, height: 44 }]}>
        <Icon name="search" color={colors.subtle} size={16} />
        <TextInput value={text} onChangeText={setText} placeholder="Search artists, sounds…" placeholderTextColor={colors.subtle} style={{ flex: 1, color: colors.text, fontFamily: 'Inter', fontSize: 13 }} autoCorrect={false} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Pressable onPress={() => setPanel((p) => !p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 34, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface }}>
          <Icon name="filter" size={16} />
          <Text style={type.smallStrong}>Filters</Text>
          {count ? <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Text style={[type.micro, { color: colors.onAccent }]}>{count}</Text></View> : null}
        </Pressable>
        <Chip label={periodLabel(filters.period)} on onPress={() => setPanel(true)} />
        <Chip label={regionLabel(filters.regions)} on={filters.regions.length > 0} onPress={() => setPanel(true)} />
        {filters.genres.length ? <Chip label={filters.genres.join(', ')} on onRemove={() => setFilters({ ...filters, genres: [] })} /> : null}
      </View>

      {panel ? (
        <Card>
          <Overline>Period</Overline>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{PERIODS.map((p) => <Chip key={p.key} label={p.label} on={filters.period === p.key} onPress={() => setFilters({ ...filters, period: p.key })} />)}</View>
          <Overline>Region</Overline>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{REGIONS.map((r) => <Chip key={r.key} label={r.label} on={filters.regions.includes(r.key)} onPress={() => toggle('regions', r.key)} />)}</View>
          <Overline>Genre</Overline>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(first?.facets.genres ?? []).map((g) => <Chip key={g.genre} label={`${g.genre} ${g.count}`} on={filters.genres.includes(g.genre)} onPress={() => toggle('genres', g.genre)} />)}</View>
          <Overline>Minimum score</Overline>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{MIN_SCORES.map((s) => <Chip key={s} label={s ? `${s}+` : 'Any'} on={filters.minScore === s} onPress={() => setFilters({ ...filters, minScore: s })} />)}</View>
          <Overline>Label status</Overline>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Chip label="Unsigned only" on={filters.label === 'unsigned'} onPress={() => setFilters({ ...filters, label: 'unsigned' })} />
            <Chip label="Any" on={filters.label === 'any'} onPress={() => setFilters({ ...filters, label: 'any' })} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Reset" tone="secondary" small onPress={() => setFilters(DEFAULTS)} />
            <Button label={`Show ${first ? format.number(first.matching) : ''} artists`} small style={{ flex: 1 }} onPress={() => setPanel(false)} />
          </View>
        </Card>
      ) : null}

      <ScreenState loading={list.isPending} error={list.isError ? errorText(list.error) : null} onRetry={() => { void list.refetch(); }}>
        {k ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {desktop ? <KpiTile label="Artists tracked" value={format.number(k.tracked)} sub={`+${format.number(k.newThisWeek)} new this week`} /> : null}
            <KpiTile label="Breaking out" value={format.number(k.breakingOut)} sub="score above 80" />
            {!desktop ? <KpiTile label="Tracked" value={format.number(k.tracked)} sub={`+${format.number(k.newThisWeek)} this week`} /> : null}
            {desktop ? <KpiTile label="On your watchlist" value={format.number(k.onWatchlist)} sub={`${k.spikedToday} spiked today`} /> : null}
            {desktop ? <KpiTile label="In pipeline" value={format.number(k.inPipeline)} sub={`${k.negotiating} negotiating`} tone="muted" /> : null}
          </View>
        ) : null}
        {items[0]?.headline ? (
          <Card onPress={() => nav.navigate('Profile', { id: items[0].id })} style={{ borderColor: colors.accent, borderRadius: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={type.caption}>Top pick today</Text>{items[0].headlineAi ? <AiTag /> : null}</View>
            <Text style={type.body}>{items[0].pseudonym}: {items[0].headline}</Text>
          </Card>
        ) : null}
        {items.length ? (
          <View style={{ gap: 8 }}>
            {items.map((row, i) => (
              <ProspectRow key={row.id} row={row} rank={i + 1} wide={desktop} onPress={() => nav.navigate('Profile', { id: row.id })} onStar={desktop ? () => watch.mutate(row) : undefined} />
            ))}
            {list.hasNextPage ? <Button label={list.isFetchingNextPage ? 'Loading…' : 'Show more'} tone="secondary" disabled={list.isFetchingNextPage} onPress={() => { void list.fetchNextPage(); }} /> : null}
          </View>
        ) : (
          <EmptyCard title="No artists match these filters" body="Loosen the filters or clear the search to see the full ranking." action={<Button label="Clear filters" tone="secondary" onPress={() => { setFilters(DEFAULTS); setText(''); }} />} />
        )}
      </ScreenState>
      <SignOutLink />
    </Shell>
  );
}
