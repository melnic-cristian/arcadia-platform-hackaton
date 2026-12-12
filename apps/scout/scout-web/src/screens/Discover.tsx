import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { Discover, DiscoverQuery, ProspectRow as Row } from '@contracts/scout';
import { breakdownRows, errorText, metaLine, MIN_SCORES, periodLabel, PERIODS, PLATFORMS, regionLabel, REGIONS, scoreText } from '@shared/copy';
import { useApi } from '../lib/api';
import { useWatchToggle } from '../lib/actions';
import { Icon } from '../ui/icons';
import { ProspectRow } from '../ui/ProspectRow';
import { Shell } from '../ui/Shell';
import { AiTag, Avatar, Button, Card, Chip, EmptyCard, KpiTile, Overline, PageHead, ProgressBar, ScoreBox, ScreenState, useIsPhone } from '../ui/ui';

type Filters = { period: DiscoverQuery['period']; genres: string[]; regions: string[]; risingOn: string[]; minScore: number; label: DiscoverQuery['label'] };
const DEFAULTS: Filters = { period: '30d', genres: [], regions: [], risingOn: [], minScore: 0, label: 'unsigned' };
type Sort = DiscoverQuery['sort'];

function toQuery(f: Filters, sort: Sort, q: string): Partial<DiscoverQuery> {
  return {
    period: f.period, sort, label: f.label, q: q.trim() || undefined,
    genres: f.genres.length ? f.genres.join(',') : undefined,
    regions: f.regions.length ? f.regions.join(',') : undefined,
    risingOn: f.risingOn.length ? f.risingOn.join(',') : undefined,
    minScore: f.minScore || undefined,
  };
}

function activeCount(f: Filters): number {
  return Number(f.period !== '30d') + Number(f.genres.length > 0) + Number(f.regions.length > 0) + Number(f.risingOn.length > 0) + Number(f.minScore > 0) + Number(f.label !== 'unsigned');
}

export function DiscoverPage() {
  const api = useApi();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [sort, setSort] = useState<Sort>('score');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const watch = useWatchToggle();

  useEffect(() => {
    const t = window.setTimeout(() => setSearch(q), 300);
    return () => window.clearTimeout(t);
  }, [q]);

  const query = useMemo(() => toQuery(filters, sort, search), [filters, sort, search]);
  const list = useInfiniteQuery({
    queryKey: qk.scout.discover(query),
    queryFn: ({ pageParam }) => api.scout.discover({ ...query, cursor: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (last: Discover) => last.next,
    placeholderData: keepPreviousData,
  });

  const first = list.data?.pages[0];
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);
  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const k = first?.kpis;
  const count = activeCount(filters);

  return (
    <Shell>
      <div className="page">
        <PageHead
          title="Discover"
          sub={phone ? 'Unsigned · ranked by momentum' : 'Unsigned artists ranked by momentum · updated daily 06:00'}
          demo={first?.demoData ?? true}
          right={phone ? (
            <button type="button" className="icon-btn ghost" aria-label="Search artists" aria-expanded={searchOpen} onClick={() => setSearchOpen((o) => !o)}>
              <Icon name="search" size={20} />
            </button>
          ) : (
            <label className="search">
              <Icon name="search" size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search artists, sounds…" aria-label="Search artists" />
            </label>
          )}
        />
        {phone && (searchOpen || q) ? (
          <label className="search">
            <Icon name="search" size={16} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search artists, sounds…" aria-label="Search artists" />
          </label>
        ) : null}

        <div className="chips">
          <div className="filter-wrap">
            <button type="button" className="filter-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen}>
              <Icon name="filter" size={16} />Filters{count ? <span className="count">{count}</span> : null}
            </button>
            {menuOpen ? (
              <FilterMenu
                filters={filters}
                facets={first?.facets.genres ?? []}
                sort={sort}
                q={search}
                onApply={(f) => { setFilters(f); setMenuOpen(false); }}
                onClose={() => setMenuOpen(false)}
              />
            ) : null}
          </div>
          <Chip label={periodLabel(filters.period)} on onClick={() => setMenuOpen(true)} />
          <Chip label={regionLabel(filters.regions)} on={filters.regions.length > 0} onClick={() => setMenuOpen(true)} onRemove={filters.regions.length ? () => setFilters({ ...filters, regions: [] }) : undefined} />
          {filters.genres.length
            ? <Chip label={filters.genres.join(', ')} on onRemove={() => setFilters({ ...filters, genres: [] })} />
            : phone ? null : <Chip label="All genres" onClick={() => setMenuOpen(true)} />}
          {filters.risingOn.length ? <Chip label={`Rising on ${filters.risingOn.map((p) => PLATFORMS.find((x) => x.key === p)?.label ?? p).join(', ')}`} on onRemove={() => setFilters({ ...filters, risingOn: [] })} /> : null}
          {filters.minScore ? <Chip label={`Score ${filters.minScore}+`} on onRemove={() => setFilters({ ...filters, minScore: 0 })} /> : null}
          {phone && filters.label === 'unsigned' ? null : (
            <Chip
              label={filters.label === 'unsigned' ? 'Unsigned only' : 'Any label status'}
              icon="info"
              on={filters.label !== 'unsigned'}
              onClick={() => setFilters({ ...filters, label: filters.label === 'unsigned' ? 'any' : 'unsigned' })}
            />
          )}
        </div>

        <ScreenState loading={list.isPending} error={list.isError ? errorText(list.error) : null} onRetry={() => { void list.refetch(); }}>
          {k ? (
            phone ? (
              <div className="kpis">
                <KpiTile label="Breaking out" value={format.number(k.breakingOut)} sub="score above 80" />
                <KpiTile label="Tracked" value={format.number(k.tracked)} sub={`+${format.number(k.newThisWeek)} this week`} />
              </div>
            ) : (
              <div className="kpis">
                <KpiTile label="Artists tracked" value={format.number(k.tracked)} sub={`+${format.number(k.newThisWeek)} new this week`} />
                <KpiTile label="Breaking out" value={format.number(k.breakingOut)} sub="score above 80" />
                <KpiTile label="On your watchlist" value={format.number(k.onWatchlist)} sub={`${k.spikedToday} spiked today`} />
                <KpiTile label="In pipeline" value={format.number(k.inPipeline)} sub={`${k.negotiating} negotiating`} tone="muted" />
              </div>
            )
          ) : null}

          {phone && items[0]?.headline ? (
            <div className="top-pick" role="button" tabIndex={0} onClick={() => navigate(`/artists/${items[0].id}`)}>
              <div className="row between"><span className="caption">Top pick today</span>{items[0].headlineAi ? <AiTag /> : null}</div>
              <p className="body">{items[0].pseudonym}: {items[0].headline}</p>
            </div>
          ) : null}

          <div className="cols">
            <div className="col">
              <div className="row between">
                <h2 className="h3">Ranked shortlist</h2>
                <label className="row caption" style={{ gap: 4 }}>
                  Sort:
                  <select className="caption" value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ background: 'transparent', border: 0, color: 'var(--muted)', cursor: 'pointer' }}>
                    <option value="score">score</option>
                    <option value="growth">growth</option>
                    <option value="newest">newest</option>
                  </select>
                </label>
              </div>
              {items.length ? (
                <div className="stack-sm">
                  {items.map((row, i) => (
                    <ProspectRow
                      key={row.id}
                      row={row}
                      rank={i + 1}
                      selected={!phone && selected?.id === row.id}
                      onOpen={() => (phone ? navigate(`/artists/${row.id}`) : setSelectedId(row.id))}
                      onStar={phone ? undefined : () => watch.mutate(row)}
                    />
                  ))}
                  {list.hasNextPage ? (
                    <Button variant="secondary" className="full" disabled={list.isFetchingNextPage} onClick={() => { void list.fetchNextPage(); }}>
                      {list.isFetchingNextPage ? 'Loading…' : `Show more · ${format.number(first!.matching - items.length)} left`}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <EmptyCard
                  title="No artists match these filters"
                  body="Loosen the filters or clear the search to see the full ranking."
                  action={<Button variant="secondary" className="inline" onClick={() => { setFilters(DEFAULTS); setQ(''); }}>Clear filters</Button>}
                />
              )}
            </div>
            {!phone && selected ? <SidePanel row={selected} onWatch={() => watch.mutate(selected)} /> : null}
          </div>
        </ScreenState>
      </div>
    </Shell>
  );
}

function SidePanel({ row, onWatch }: { row: Row; onWatch: () => void }) {
  const api = useApi();
  const navigate = useNavigate();
  const profile = useQuery({ queryKey: qk.scout.prospect(row.id), queryFn: () => api.scout.prospect(row.id) });
  const parts = breakdownRows(profile.data?.scoreBreakdown);
  return (
    <div className="col panel">
      <Card>
        <div className="row">
          <Avatar initials={row.initials} size={44} />
          <div className="grow stack-xs">
            <h2 className="h2">{row.pseudonym}</h2>
            <span className="caption">{metaLine(row)}</span>
          </div>
          <ScoreBox score={scoreText(row.score)} big />
        </div>
        <div className="row between">
          <span className="small-strong">Why this one, why now</span>
          {profile.data?.why.ai ? <AiTag /> : null}
        </div>
        {profile.isPending ? <div className="skeleton" style={{ height: 96 }} /> : profile.isError ? (
          <p className="caption">{errorText(profile.error)}</p>
        ) : (
          <ul className="bullets">{profile.data.why.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
        )}
        <div className="row">
          <Button size="sm" onClick={() => navigate(`/artists/${row.id}`)}>Open profile</Button>
          <Button size="sm" variant="secondary" icon={row.watching ? 'star-on' : 'star'} onClick={onWatch}>{row.watching ? 'Watching' : 'Watch'}</Button>
        </div>
      </Card>
      {parts.length ? (
        <Card>
          <Overline>Score breakdown</Overline>
          <div className="breakdown">
            {parts.map((p) => (
              <div key={p.label} className="stack-sm">
                <div className="row between"><span className="caption text">{p.label}</span><span className="caption">{p.value}</span></div>
                <ProgressBar value={p.value} />
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

type Sub = 'period' | 'genre' | 'region' | 'rising' | 'score' | 'label';

/** Figma 42:1962: filter list on the left, the chosen submenu on the right, "Apply · N artists". */
function FilterMenu({ filters, facets, sort, q, onApply, onClose }: { filters: Filters; facets: { genre: string; count: number }[]; sort: Sort; q: string; onApply: (f: Filters) => void; onClose: () => void }) {
  const api = useApi();
  const [draft, setDraft] = useState<Filters>(filters);
  const [sub, setSub] = useState<Sub>('genre');
  const [genreSearch, setGenreSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const previewQuery = useMemo(() => toQuery(draft, sort, q), [draft, sort, q]);
  const preview = useQuery({ queryKey: qk.scout.discover(previewQuery), queryFn: () => api.scout.discover(previewQuery), placeholderData: keepPreviousData });

  useEffect(() => {
    const on = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener('mousedown', on);
    return () => document.removeEventListener('mousedown', on);
  }, [onClose]);

  const toggle = (key: 'genres' | 'regions' | 'risingOn', value: string) => {
    const list = draft[key];
    setDraft({ ...draft, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  };

  const items: { key: Sub; label: string; value: string; accent?: boolean }[] = [
    { key: 'period', label: 'Period', value: periodLabel(draft.period) },
    { key: 'genre', label: 'Genre', value: draft.genres.length ? `${draft.genres.length} selected` : 'All', accent: draft.genres.length > 0 },
    { key: 'region', label: 'Region', value: regionLabel(draft.regions) },
    { key: 'rising', label: 'Rising on', value: draft.risingOn.length ? `${draft.risingOn.length} selected` : 'Any platform', accent: draft.risingOn.length > 0 },
    { key: 'score', label: 'Minimum score', value: draft.minScore ? `${draft.minScore}+` : 'Any' },
    { key: 'label', label: 'Label status', value: draft.label === 'unsigned' ? 'Unsigned only' : 'Any' },
  ];

  const check = (on: boolean) => <span className={`check ${on ? 'on' : ''}`}>{on ? <Icon name="check" size={12} /> : null}</span>;
  const genres = facets.filter((g) => g.genre.toLowerCase().includes(genreSearch.toLowerCase()));

  return (
    <div className="filter-menu" ref={ref}>
      <div className="menu">
        <Overline className="subtle" >Filters</Overline>
        {items.map((i) => (
          <button key={i.key} type="button" className={`menu-item ${sub === i.key ? 'on' : ''}`} onClick={() => setSub(i.key)}>
            {i.label}<span className={`val ${i.accent ? 'accent' : ''}`}>{i.value}</span><Icon name="chev" size={12} />
          </button>
        ))}
      </div>
      <div className="menu wide">
        <Overline className="subtle">{items.find((i) => i.key === sub)?.label}</Overline>
        {sub === 'genre' ? (
          <>
            <label className="search" style={{ width: '100%', height: 34 }}>
              <Icon name="search" size={14} />
              <input value={genreSearch} onChange={(e) => setGenreSearch(e.target.value)} placeholder="Search genres" />
            </label>
            <div style={{ maxHeight: 240, overflowY: 'auto' }}>
              {genres.map((g) => (
                <button key={g.genre} type="button" className="menu-item" onClick={() => toggle('genres', g.genre)}>
                  {check(draft.genres.includes(g.genre))}{g.genre}<span className="val">{g.count}</span>
                </button>
              ))}
              {!genres.length ? <p className="caption" style={{ padding: 8 }}>No genre matches.</p> : null}
            </div>
          </>
        ) : null}
        {sub === 'period' ? PERIODS.map((p) => (
          <button key={p.key} type="button" className="menu-item" onClick={() => setDraft({ ...draft, period: p.key })}>{check(draft.period === p.key)}{p.label}</button>
        )) : null}
        {sub === 'region' ? REGIONS.map((r) => (
          <button key={r.key} type="button" className="menu-item" onClick={() => toggle('regions', r.key)}>{check(draft.regions.includes(r.key))}{r.label}</button>
        )) : null}
        {sub === 'rising' ? PLATFORMS.map((p) => (
          <button key={p.key} type="button" className="menu-item" onClick={() => toggle('risingOn', p.key)}>{check(draft.risingOn.includes(p.key))}{p.label}</button>
        )) : null}
        {sub === 'score' ? MIN_SCORES.map((s) => (
          <button key={s} type="button" className="menu-item" onClick={() => setDraft({ ...draft, minScore: s })}>{check(draft.minScore === s)}{s ? `${s}+` : 'Any score'}</button>
        )) : null}
        {sub === 'label' ? (
          <>
            <button type="button" className="menu-item" onClick={() => setDraft({ ...draft, label: 'unsigned' })}>{check(draft.label === 'unsigned')}Unsigned only</button>
            <button type="button" className="menu-item" onClick={() => setDraft({ ...draft, label: 'any' })}>{check(draft.label === 'any')}Any label status</button>
          </>
        ) : null}
        <div className="row between" style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4 }}>
          <button type="button" className="caption" onClick={() => setDraft(DEFAULTS)}>Reset</button>
          <Button size="sm" onClick={() => onApply(draft)}>Apply{preview.data ? ` · ${format.number(preview.data.matching)} artists` : ''}</Button>
        </div>
      </div>
    </div>
  );
}
