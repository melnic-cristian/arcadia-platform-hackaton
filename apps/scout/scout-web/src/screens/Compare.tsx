import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, metaLine, scoreText } from '@shared/copy';
import { useApi } from '../lib/api';
import { COMPARE_MAX, compareStore } from '../lib/compare';
import { Icon } from '../ui/icons';
import { Shell } from '../ui/Shell';
import { AiTag, Avatar, Card, Chip, CloseButton, EmptyCard, Modal, PageHead, ScoreBox, ScreenState, useIsPhone } from '../ui/ui';

/** Rows where a higher number is the stronger signal; the leader is shown in lime. */
const NUMERIC = new Set(['Scout score', 'Spotify monthly listeners', 'Follower growth 30 d / 90 d', 'Follower growth · 30 d / 90 d', 'YouTube subscribers 30 d', 'YouTube subscribers · 30 d', 'Releases in 6 months', 'Engagement (likes per view)', 'Short-video sound uses', 'Platforms growing at once']);

function lead(value: string | null): number | null {
  if (!value) return null;
  const m = value.replace(/,/g, '').match(/[-+−]?\d+(\.\d+)?\s*([KM])?/);
  if (!m) return null;
  const n = Number(m[0].replace('−', '-').replace(/[KM]/, '').trim());
  return m[2] === 'M' ? n * 1_000_000 : m[2] === 'K' ? n * 1000 : n;
}

export function ComparePage() {
  const api = useApi();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const ids = useMemo(() => {
    const fromUrl = (params.get('ids') ?? '').split(',').filter(Boolean);
    return (fromUrl.length ? fromUrl : compareStore.get()).slice(0, COMPARE_MAX);
  }, [params]);

  useEffect(() => { compareStore.set(ids); }, [ids]);
  const setIds = (next: string[]) => setParams(next.length ? { ids: next.join(',') } : {}, { replace: true });

  const data = useQuery({ queryKey: qk.scout.compare(ids), queryFn: () => api.scout.compare(ids), enabled: ids.length > 0, placeholderData: keepPreviousData });
  const prospects = data.data?.prospects ?? [];
  const cols = `minmax(150px, 1.1fr) repeat(${Math.max(prospects.length, 1)}, minmax(${phone ? 120 : 160}px, 1fr))`;

  return (
    <Shell>
      <div className="page">
        <PageHead title="Compare" sub="Same signals, side by side · last 30 days" demo={prospects.some((p) => p.demo)} />
        <div className="chips">
          {prospects.map((p) => <Chip key={p.id} label={p.pseudonym} on onClick={() => navigate(`/artists/${p.id}`)} onRemove={() => setIds(ids.filter((x) => x !== p.id))} />)}
          {ids.length < COMPARE_MAX ? <Chip label="Add artist" icon="plus" onClick={() => setAdding(true)} /> : null}
        </div>
        {ids.length === 0 ? (
          <EmptyCard title="Pick artists to compare" body="Add two to four artists. Use Add to compare on a profile, or add them here." />
        ) : (
          <ScreenState loading={data.isPending} error={data.isError ? errorText(data.error) : null} onRetry={() => { void data.refetch(); }}>
            {data.data ? (
              <>
                <div style={{ overflowX: 'auto' }}>
                  <div className="compare" style={{ gridTemplateColumns: cols, minWidth: phone ? 150 + prospects.length * 120 : undefined }}>
                    <div className="cell head label">Signal</div>
                    {prospects.map((p) => (
                      <div key={p.id} className="cell head" role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => navigate(`/artists/${p.id}`)}>
                        <Avatar initials={p.initials} size={28} />
                        <span className="small-strong">{p.pseudonym}</span>
                      </div>
                    ))}
                    {data.data.rows.map((r) => {
                      const nums = r.values.map(lead);
                      const best = NUMERIC.has(r.signal) && prospects.length > 1 ? Math.max(...nums.filter((n): n is number => n != null)) : null;
                      return (
                        <div key={r.signal} style={{ display: 'contents' }}>
                          <div className="cell label">{r.signal}</div>
                          {r.values.map((v, i) => (
                            <div key={`${r.signal}-${prospects[i]?.id ?? i}`} className={`cell ${best != null && nums[i] === best ? 'accent' : 'text'}`} style={best != null && nums[i] === best ? { fontWeight: 600 } : undefined}>{v ?? '—'}</div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
                {data.data.standsOut.bullets.length ? (
                  <Card>
                    <div className="row between">
                      <span className="small-strong">What stands out</span>
                      {data.data.standsOut.ai ? <AiTag /> : <span className="micro subtle">{data.data.standsOut.label}</span>}
                    </div>
                    <ul className="bullets">{data.data.standsOut.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
                  </Card>
                ) : null}
              </>
            ) : null}
          </ScreenState>
        )}
      </div>
      {adding ? <AddToCompare exclude={ids} onClose={() => setAdding(false)} onPick={(id) => { setIds([...ids, id]); setAdding(false); }} /> : null}
    </Shell>
  );
}

/** Figma 42:2225 / 45:2466: search the tracked artists and add one column. */
function AddToCompare({ exclude, onClose, onPick }: { exclude: string[]; onClose: () => void; onPick: (id: string) => void }) {
  const api = useApi();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setQ(text.trim()), 300);
    return () => window.clearTimeout(t);
  }, [text]);
  const top = useQuery({ queryKey: qk.scout.discover({ sort: 'score' }), queryFn: () => api.scout.discover({ sort: 'score' }), enabled: q.length < 2 });
  const search = useQuery({ queryKey: qk.scout.search(q), queryFn: () => api.scout.search(q), enabled: q.length >= 2 });
  const rows = (q.length >= 2 ? search.data : top.data?.items)?.filter((r) => !exclude.includes(r.id)).slice(0, 8);
  const loading = q.length >= 2 ? search.isPending : top.isPending;

  return (
    <Modal onClose={onClose}>
      <div className="row">
        <h2 className="h2 grow">Add an artist to compare</h2>
        <CloseButton onClick={onClose} />
      </div>
      <label className="search" style={{ width: '100%' }}>
        <Icon name="search" size={16} />
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Search tracked artists" />
      </label>
      {loading ? <div className="skeleton" style={{ height: 52 }} /> : null}
      {rows?.length === 0 ? <p className="caption">No artist matches.</p> : null}
      <div className="stack-xs">
        {rows?.map((r) => (
          <button key={r.id} type="button" className="menu-item" onClick={() => onPick(r.id)} style={{ padding: '8px 4px' }}>
            <Avatar initials={r.initials} size={32} />
            <span className="grow stack-xs">
              <span className="small-strong">{r.pseudonym}</span>
              <span className="micro">{metaLine(r)}</span>
            </span>
            <ScoreBox score={scoreText(r.score)} />
          </button>
        ))}
      </div>
    </Modal>
  );
}
