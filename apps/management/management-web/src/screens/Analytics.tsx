import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { SongListItem } from '@contracts/management';
import type { AiBullets } from '@contracts/common';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { dayMonth, f, pct } from '../lib/format';
import { AlertCard } from '../ui/blocks';
import { LineChart, StackedBars, pickTicks } from '../ui/charts';
import { DiscoHost } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { BackButton, Shell } from '../ui/Shell';
import { TopActions } from '../ui/TopBar';
import { Button, KpiTile, Legend, Mascot, PageHead, ScreenState, ShareRow } from '../ui/ui';
import { Icon } from '../ui/icons';

const COLORS = { spotify: 'var(--accent)', youtube: 'var(--danger)', apple_music: 'var(--purple-text)', other: 'var(--compare)' } as Record<string, string>;
const KEYS = [{ label: 'Spotify', color: COLORS.spotify! }, { label: 'YouTube', color: COLORS.youtube! }, { label: 'Apple Music', color: COLORS.apple_music! }];
const change = (n: number | null | undefined) => (n == null ? null : f.signedPercent(n));
const toneOf = (n: number | null | undefined) => (n == null ? '' : n >= 0 ? 'good' : 'danger');
const compact = (n: number) => f.compact(n);

function Insights({ data, title = 'What changed' }: { data: AiBullets; title?: string }) {
  if (!data.bullets.length) return null;
  return (
    <div className="card" style={{ borderColor: 'var(--purple-border)', background: 'var(--purple-surface)' }}>
      <div className="row"><Icon name="spark" size={14} color="var(--purple-text)" /><span className="small-strong grow" style={{ color: 'var(--purple-text)' }}>{title}</span><span className="micro">{data.label}</span></div>
      <ul className="bullets">{data.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
    </div>
  );
}

function SongRow({ s, on, onClick, value }: { s: SongListItem; on?: boolean; onClick: () => void; value?: string }) {
  return (
    <button type="button" className={`media-row ${on ? 'selected-row' : ''}`} onClick={onClick}>
      <span className="art"><Icon name="music" size={16} /></span>
      <span className="grow stack-xs" style={{ textAlign: 'left' }}><span className="small-strong">{s.title}</span><span className="micro">{s.artist} · {dayMonth(s.releasedOn)}</span></span>
      <span className="value"><span className="small-strong">{value ?? compact(s.plays)}</span>{s.changePct != null ? <span className={`micro ${toneOf(s.changePct)}`}>{change(s.changePct)}</span> : null}</span>
    </button>
  );
}

function useParam(name: string): [string | null, (v: string | null) => void] {
  const [params, setParams] = useSearchParams();
  return [params.get(name), (v) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(name, v); else n.delete(name); return n; }, { replace: true })];
}

/** All channels (Figma 25:4111, phone 27:5053). */
export function ChannelsView() {
  const api = useApi();
  const navigate = useNavigate();
  const flt = useFilters({ period: '90d' });
  const q = useQuery({ queryKey: qk.management.channels(flt.query), queryFn: () => api.m.channels(flt.query) });
  const d = q.data;
  return (
    <>
      <FilterBar events={false} defaultPeriod="90d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {d ? (
          <>
            <div className="kpis five">
              <KpiTile label="Total streams + views" value={compact(d.kpis.total.value)} sub={change(d.kpis.total.changePct) ? `${change(d.kpis.total.changePct)} ${d.filters.prevLabel ?? ''}` : null} tone={toneOf(d.kpis.total.changePct)} />
              {d.kpis.channels.map((c) => <KpiTile key={c.channel} label={c.label} value={compact(c.value)} sub={change(c.changePct)} tone={toneOf(c.changePct)} />)}
            </div>
            <div className="cols">
              <div className="col">
                <div className="card">
                  <div className="card-head"><h3 className="h3">Streams and views by channel</h3></div>
                  <StackedBars keys={KEYS} bars={d.bars.map((b) => ({ label: b.label, values: [b.spotify, b.youtube, b.apple_music] }))} />
                </div>
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Channel</th><th>Plays</th><th>Listeners</th><th>vs prior</th><th>Top song</th><th>Share</th></tr></thead>
                    <tbody>{d.table.map((r) => (
                      <tr key={r.channel}><td><span className="row"><i style={{ width: 8, height: 8, borderRadius: 4, background: COLORS[r.channel] ?? COLORS.other, display: 'inline-block' }} /><b>{r.label}</b></span></td>
                        <td className="num">{compact(r.plays)}</td><td className="num">{r.listeners != null ? compact(r.listeners) : '—'}</td><td className={`num ${toneOf(r.changePct)}`}>{change(r.changePct) ?? '—'}</td><td>{r.topSong ?? '—'}</td><td className="num">{pct(r.sharePct)}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
              <div className="col">
                <div className="card">
                  <div className="card-head"><h3 className="h3">Top songs · all channels</h3><span className="caption">Plays</span></div>
                  {d.topSongs.map((s) => <SongRow key={s.id} s={s} onClick={() => navigate(`/songs/${s.id}`)} />)}
                </div>
                <Insights data={d.insights} />
              </div>
            </div>
            <p className="caption subtle">Source: {d.source}</p>
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

/** Releases (Figma 25:4701, phone 27:5233): last 90 days; the selected one's first 28 days vs the previous release. */
export function ReleasesView() {
  const api = useApi();
  const flt = useFilters({ period: '90d' });
  const [sel, setSel] = useParam('release');
  const q = useQuery({ queryKey: qk.management.releases(flt.query), queryFn: () => api.m.releases(flt.query) });
  const id = sel ?? q.data?.releases[0]?.id ?? null;
  const r = useQuery({ queryKey: qk.management.release(id ?? ''), queryFn: () => api.m.release(id!), enabled: !!id });
  const d = r.data;
  const navigate = useNavigate();
  return (
    <>
      <FilterBar events={false} defaultPeriod="90d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()} empty={q.data && !q.data.releases.length ? 'No releases in this period.' : null}>
        {q.data ? (
          <div className="cols">
            <div className="col">
              {r.isPending ? <ScreenState loading>{null}</ScreenState> : d ? (
                <DiscoHost scope={{ releaseId: d.release.id }}>
                  {d.alert ? <AlertCard a={d.alert} /> : null}
                  <div className="kpis">
                    <KpiTile label={`Plays · first ${Math.min(28, d.release.days)} days`} value={compact(d.kpis.plays.value)} sub={d.kpis.plays.changePct != null ? `${change(d.kpis.plays.changePct)} vs ${d.release.prevTitle ?? 'previous release'}` : null} tone={toneOf(d.kpis.plays.changePct)} />
                    <KpiTile label="Spotify save rate" value={pct(d.kpis.saveRate.value, 1)} sub={d.kpis.saveRate.labelAvg != null ? `label avg ${pct(d.kpis.saveRate.labelAvg, 1)}` : null} tone="good" />
                    <KpiTile label="Playlist reach" value={compact(d.kpis.playlistReach.value)} sub={`${d.kpis.playlistReach.playlists} playlists`} tone="good" />
                    <KpiTile label="Shazams" value={compact(d.kpis.shazams.value)} sub={d.kpis.shortViews.value ? `${compact(d.kpis.shortViews.value)} Shorts views` : null} tone="good" />
                  </div>
                  <div className="card">
                    <div className="card-head"><h3 className="h3">{d.release.title} · daily plays since release</h3><Legend items={[{ label: d.release.title }, ...(d.release.prevTitle ? [{ label: d.release.prevTitle, compare: true }] : [])]} /></div>
                    <LineChart height={150} series={[{ points: d.chart.points.map((p) => p.previous), compare: true, dashed: true, name: d.release.prevTitle ?? 'Previous release' }, { points: d.chart.points.map((p) => p.current), name: d.release.title }]}
                      labels={d.chart.points.map((p) => (p.day === 0 ? 'Release day' : `Day ${p.day}`))} format={(v) => `${compact(v)} plays`}
                      ticks={pickTicks(d.chart.points.map((p) => (p.day === 0 ? 'Release day' : `Day ${p.day}`)), 4)} note={d.chart.note} />
                  </div>
                  <div className="card">
                    <span className="overline">Per channel · first {Math.min(28, d.release.days)} days</span>
                    <div className="grid3" style={{ gridTemplateColumns: `repeat(${Math.max(1, d.split.length)}, minmax(0, 1fr))` }}>
                      {d.split.map((s) => <ShareRow key={s.channel} label={s.label} pct={(s.plays / Math.max(1, ...d.split.map((x) => x.plays))) * 100} value={compact(s.plays)} />)}
                    </div>
                  </div>
                  <div className="row"><span className="caption subtle grow">Source: {d.source}</span><Button inline small variant="secondary" onClick={() => navigate(`/songs/${d.release.trackId}`)}>See all channels</Button></div>
                </DiscoHost>
              ) : r.isError ? <ScreenState error={errorText(r.error)} onRetry={() => void r.refetch()}>{null}</ScreenState> : null}
            </div>
            <div className="col">
              <div className="card">
                <h3 className="h3">Recent releases</h3>
                <p className="caption">First 28 days, all channels · vs the artist’s previous release</p>
                {q.data.releases.map((x) => (
                  <button key={x.id} type="button" className={`media-row ${x.id === id ? 'selected-row' : ''}`} onClick={() => setSel(x.id)}>
                    <span className="art"><Icon name="music" size={16} /></span>
                    <span className="grow stack-xs" style={{ textAlign: 'left' }}><span className="small-strong">{x.title}</span><span className="micro">{x.artist} · {x.kind} · {dayMonth(x.releasedOn)}</span></span>
                    <span className="value"><span className="small-strong">{compact(x.plays)}</span>{x.changePct != null ? <span className={`micro ${toneOf(x.changePct)}`}>{change(x.changePct)}</span> : null}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </ScreenState>
    </>
  );
}

/** Spotify (25:5311) and Apple Music (26:4775): a song list, the selected song on the right. */
function SongsChannel({ channel }: { channel: 'spotify' | 'apple_music' }) {
  const api = useApi();
  const navigate = useNavigate();
  const flt = useFilters({ period: '28d' });
  const [sel, setSel] = useParam('song');
  const q = useQuery({ queryKey: qk.management.songs(channel, flt.query), queryFn: () => api.m.songs(channel, flt.query) });
  const id = sel ?? q.data?.songs[0]?.id ?? null;
  const s = useQuery({ queryKey: qk.management.song(id ?? '', channel, flt.query), queryFn: () => api.m.song(id!, channel, flt.query), enabled: !!id });
  const d = s.data;
  return (
    <>
      <FilterBar events={false} defaultPeriod="28d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()} empty={q.data && !q.data.songs.length ? 'No songs for these artists.' : null}>
        {q.data ? (
          <div className="songs-layout">
            <div className="card">
              <div className="card-head"><h3 className="h3">Songs</h3><span className="caption">Sort: {channel === 'spotify' ? 'streams' : 'plays'}</span></div>
              {q.data.songs.map((x) => <SongRow key={x.id} s={x} on={x.id === id} onClick={() => setSel(x.id)} />)}
            </div>
            <div className="col">
              {s.isPending ? <ScreenState loading>{null}</ScreenState> : s.isError ? <ScreenState error={errorText(s.error)} onRetry={() => void s.refetch()}>{null}</ScreenState> : d ? (
                <>
                  <div className="row"><span className="art" style={{ width: 48, height: 48 }}><Icon name="music" size={20} /></span><div className="grow stack-xs"><span className="h2">{d.track.title}</span><span className="caption">{d.track.artist} · released {dayMonth(d.track.releasedOn)}</span></div>
                    <Button inline small variant="secondary" onClick={() => navigate(`/songs/${d.track.id}?from=${channel}`)}>See all channels<Icon name="next" size={14} /></Button></div>
                  <div className="kpis">{d.kpis.map((k) => <KpiTile key={k.key} label={k.label} value={k.key.includes('rate') ? pct(k.value, 1) : compact(k.value)} sub={k.sub ?? change(k.changePct)} tone={k.changePct != null ? toneOf(k.changePct) : 'good'} />)}</div>
                  <div className="cols halves">
                    <div className="col">
                      <div className="card">
                        <div className="card-head"><h3 className="h3">{channel === 'spotify' ? 'Streams' : 'Plays'} per day</h3><Legend items={[{ label: d.track.title }, { label: `${d.track.artist} song average`, compare: true }]} /></div>
                        <LineChart height={140} series={[{ points: d.chart.points.map((p) => p.average), compare: true, dashed: true, name: `${d.track.artist} song average` }, { points: d.chart.points.map((p) => p.track), name: d.track.title }]} labels={d.chart.points.map((p) => p.label)} format={compact} ticks={pickTicks(d.chart.points.map((p) => p.label), 4)} note={d.chart.note} />
                      </div>
                      {d.sources.length ? <div className="card"><span className="overline">Where {channel === 'spotify' ? 'streams' : 'plays'} come from</span>{d.sources.map((x) => <ShareRow key={x.label} label={x.label} pct={x.sharePct} />)}</div> : null}
                    </div>
                    <div className="col">
                      {d.playlists.length ? (
                        <div className="card"><span className="overline">Top playlists</span>{d.playlists.map((p) => (
                          <div key={p.name} className="stack-xs"><span className="small-strong">{p.name}</span><span className="micro">{[p.kind, p.followers != null ? `${compact(p.followers)} followers` : null, p.since ? `since ${dayMonth(p.since)}` : null].filter(Boolean).join(' · ')}</span></div>
                        ))}</div>
                      ) : null}
                      <div className="card"><span className="overline">{channel === 'spotify' ? 'Top listener cities' : 'Shazams by city'}</span>{d.cities.map((c) => <ShareRow key={c.city} label={c.city} pct={c.sharePct} value={compact(c.value)} />)}<p className="micro">{d.citiesLabel}</p></div>
                      {d.insights ? <Insights data={d.insights} title="What the data says" /> : null}
                    </div>
                  </div>
                  <p className="caption subtle">Source: {d.source}</p>
                </>
              ) : null}
            </div>
          </div>
        ) : null}
      </ScreenState>
    </>
  );
}
export const SpotifyView = () => <SongsChannel channel="spotify" />;
export const AppleView = () => <SongsChannel channel="apple_music" />;

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

/** YouTube (Figma 26:5033, phone 27:5769): views, Shorts, watch time; a video's views per day, retention and traffic. */
export function YouTubeView() {
  const api = useApi();
  const flt = useFilters({ period: '28d' });
  const [sel, setSel] = useParam('video');
  const q = useQuery({ queryKey: qk.management.youtube(flt.query), queryFn: () => api.m.youtube(flt.query) });
  const id = sel ?? q.data?.videos[0]?.id ?? null;
  const v = useQuery({ queryKey: qk.management.video(id ?? '', flt.query), queryFn: () => api.m.video(id!, flt.query), enabled: !!id });
  const navigate = useNavigate();
  const d = v.data;
  return (
    <>
      <FilterBar events={false} defaultPeriod="28d" />
      <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
        {q.data ? (
          <>
            <div className="kpis five">{q.data.kpis.map((k) => <KpiTile key={k.key} label={k.label} value={k.key.includes('duration') || k.key.includes('avg') ? mmss(k.value) : compact(k.value)} sub={k.sub ?? change(k.changePct)} tone={toneOf(k.changePct)} />)}</div>
            <div className="songs-layout">
              <div className="card">
                <div className="card-head"><h3 className="h3">Videos</h3><span className="caption">Views</span></div>
                {q.data.videos.map((x) => (
                  <button key={x.id} type="button" className={`media-row ${x.id === id ? 'selected-row' : ''}`} onClick={() => setSel(x.id)}>
                    <span className="art" style={{ color: 'var(--danger)' }}><Icon name="play" size={16} /></span>
                    <span className="grow stack-xs" style={{ textAlign: 'left' }}><span className="small-strong">{x.title}</span><span className="micro">{x.artist} · {x.kind} · {mmss(x.durationSec)}</span></span>
                    <span className="value"><span className="small-strong">{compact(x.views)}</span>{x.changePct != null ? <span className={`micro ${toneOf(x.changePct)}`}>{change(x.changePct)}</span> : null}</span>
                  </button>
                ))}
              </div>
              <div className="col">
                {v.isPending ? <ScreenState loading>{null}</ScreenState> : d ? (
                  <>
                    <div className="row"><div className="grow stack-xs"><span className="h2">{d.video.title}</span><span className="caption">{d.video.artist} · {d.video.kind} · published {dayMonth(d.video.publishedAt)}</span></div>
                      {d.video.trackId ? <Button inline small variant="secondary" onClick={() => navigate(`/songs/${d.video.trackId}?from=youtube`)}>See all channels<Icon name="next" size={14} /></Button> : null}</div>
                    <div className="kpis">
                      <KpiTile label="Views" value={compact(d.video.views)} />
                      <KpiTile label="Watch time" value={`${compact(Math.round(d.video.watchMinutes / 60))} h`} />
                      <KpiTile label="Avg. view duration" value={d.video.avgViewSec != null ? mmss(d.video.avgViewSec) : '—'} sub={`of ${mmss(d.video.durationSec)}`} />
                    </div>
                    <div className="card"><h3 className="h3">Views per day</h3><LineChart height={140} series={[{ points: d.chart.points.map((p) => p.views), color: 'var(--danger)', name: 'Views' }]} labels={d.chart.points.map((p) => p.label)} format={compact} ticks={pickTicks(d.chart.points.map((p) => p.label), 4)} note={d.chart.note} /></div>
                    <div className="cols halves">
                      <div className="card"><span className="overline">Audience retention</span>{d.retention.map((r) => <ShareRow key={r.label} label={r.label} pct={r.pct} />)}</div>
                      <div className="card"><span className="overline">Traffic sources</span>{d.traffic.map((t) => <ShareRow key={t.label} label={t.label} pct={t.sharePct} />)}</div>
                    </div>
                  </>
                ) : null}
                <Insights data={q.data.insights} />
              </div>
            </div>
            <p className="caption subtle">Source: {q.data.source}</p>
          </>
        ) : null}
      </ScreenState>
    </>
  );
}

/** Song · all channels (Figma 26:5303, phone 28:5568). */
export function SongPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const api = useApi();
  const toast = useToast();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: qk.management.songAll(id), queryFn: () => api.m.songAllChannels(id) });
  const d = q.data;
  const from = params.get('from');
  const alert = d?.fanApp.alert ?? null;
  const push = useMutation({
    mutationFn: () => api.m.draftCampaign({ templateId: alert!.templateIds[0]!, alertKey: alert!.key, artistId: d!.track.artistId }),
    onSuccess: (c) => navigate(`/campaigns/${c.id}`),
    onError: (e) => toast(errorText(e)),
  });
  return (
    <Shell>
      <DiscoHost scope={alert?.releaseId ? { releaseId: alert.releaseId } : { artistId: d?.track.artistId }}>
        <div className="page">
          <PageHead left={<BackButton fallback="/?view=spotify" />} title={d ? `${d.track.title} · all channels` : 'Song'}
            sub={d ? `${d.track.artist} · released ${dayMonth(d.track.releasedOn)}${from ? ` · opened from ${from === 'apple_music' ? 'Apple Music' : from === 'youtube' ? 'YouTube' : 'Spotify'} view` : ''}` : null} demo={d?.demoData} right={<TopActions />} />
          <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
            {d ? (
              <>
                <div className="kpis five">
                  <KpiTile label="All plays + views" value={compact(d.kpis.total)} sub={`since ${dayMonth(d.track.releasedOn)}`} tone="good" />
                  <KpiTile label="Spotify" value={compact(d.kpis.spotify.plays)} sub={`${pct(d.kpis.spotify.saveRate, 1)} save rate`} tone="good" />
                  <KpiTile label="YouTube" value={`${compact(d.kpis.youtube.video)} + ${compact(d.kpis.youtube.shorts)} Shorts`} sub={d.kpis.youtube.at30 != null ? `${pct(d.kpis.youtube.at30)} at 0:30` : null} tone="good" />
                  <KpiTile label="Apple Music" value={compact(d.kpis.apple.plays)} sub={change(d.kpis.apple.changePct)} tone={toneOf(d.kpis.apple.changePct)} />
                  <KpiTile label="Shazams" value={compact(d.kpis.shazams.value)} sub={d.kpis.shazams.topCity ? `most in ${d.kpis.shazams.topCity}` : null} tone="good" />
                </div>
                <div className="cols">
                  <div className="col">
                    <div className="card"><h3 className="h3">Plays per channel · every {d.bucketDays} days</h3>
                      <StackedBars keys={KEYS} bars={d.bars.map((b) => ({ label: b.label, values: [b.spotify, b.youtube, b.apple_music] }))} />
                    </div>
                    <div className="table-wrap">
                      <table className="data">
                        <thead><tr><th>Channel</th><th>Plays</th><th>Listeners</th><th>Engagement</th><th>Trend</th></tr></thead>
                        <tbody>{d.table.map((r) => (
                          <tr key={r.channel}><td><span className="row"><i style={{ width: 8, height: 8, borderRadius: 4, background: COLORS[r.channel] ?? COLORS.other, display: 'inline-block' }} /><b>{r.label}</b></span></td>
                            <td className="num">{compact(r.plays)}</td><td className="num">{r.listeners != null ? compact(r.listeners) : '—'}</td><td>{r.engagement || '—'}</td><td className={`num ${toneOf(r.trendPct)}`}>{change(r.trendPct) ?? '—'}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </div>
                  <div className="col">
                    <Insights data={d.insights} title="What the data says" />
                    <div className={`card ${d.fanApp.announced ? '' : 'selected'}`} style={d.fanApp.announced ? undefined : { borderColor: 'var(--warning)' }}>
                      <div className="row"><Icon name="bell" size={16} color={d.fanApp.announced ? 'var(--good)' : 'var(--warning)'} /><span className="small-strong">{d.fanApp.announced ? 'Announced in the Fan app' : 'Not announced in the Fan app yet'}</span></div>
                      <span className="caption">{f.number(d.fanApp.followers)} fans follow {d.track.artist} in the Fan app.{d.fanApp.lastPush ? ` Last push ${dayMonth(d.fanApp.lastPush)}.` : ''}</span>
                      {alert?.templateIds.length ? <Button inline disabled={push.isPending} onClick={() => push.mutate()}><Mascot size={14} />{push.isPending ? 'Preparing…' : 'Create push from template'}</Button> : null}
                    </div>
                  </div>
                </div>
                <p className="caption subtle">Source: {d.source}</p>
              </>
            ) : null}
          </ScreenState>
        </div>
      </DiscoHost>
    </Shell>
  );
}
