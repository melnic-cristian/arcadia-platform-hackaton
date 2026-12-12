import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { AiBullets } from '@contracts/common';
import { CHANNELS, asChannel, changeText, changeTone } from '@shared/copy';
import { errorText, useApi } from '../lib/api';
import { BackButton, Shell, SignOutLink } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { AiTag, Card, CardHead, EmptyCard, KpiTile, Legend, LineChart, PageHead, ScreenState, ShareRow } from '../ui/ui';

/** S2 My performance (Figma phone 52:892, desktop 49:627), four views: all channels, Spotify, Apple Music, YouTube. */
export function PerformancePage() {
  const api = useApi();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const channel = asChannel(params.get('channel'));
  const index = CHANNELS.findIndex((c) => c.id === channel);
  const perf = useQuery({ queryKey: qk.artist.performance(channel), queryFn: () => api.artist.performance(channel) });
  const data = perf.data;

  function step(delta: number) {
    const next = CHANNELS[(index + delta + CHANNELS.length) % CHANNELS.length];
    setParams(next.id === 'all' ? {} : { channel: next.id }, { replace: true });
  }

  const switcher = (
    <div className="switcher">
      <button type="button" aria-label="Previous view" onClick={() => step(-1)}><Icon name="prev" size={16} /></button>
      <div className="label">
        <span className="small-strong">{data?.channelLabel ?? CHANNELS[index].label}</span>
        <span className="micro">View {index + 1} of {CHANNELS.length}</span>
      </div>
      <button type="button" aria-label="Next view" onClick={() => step(1)}><Icon name="next" size={16} /></button>
    </div>
  );

  return (
    <Shell>
      <div className="page">
        <PageHead title="My performance" sub={`Streaming and video · ${data?.periodLabel ?? 'last 28 days'}`} demo={data?.demoData !== false} right={<span className="hide-phone">{switcher}</span>} />
        <div className="show-phone" style={{ alignSelf: 'center' }}>{switcher}</div>
        <ScreenState
          loading={perf.isLoading}
          error={perf.isError ? errorText(perf.error) : null}
          onRetry={() => { void perf.refetch(); }}
          empty={!data || data.kpis.length === 0 ? <EmptyCard title="Your numbers arrive tomorrow" body="First sync runs at 06:00." /> : undefined}
        >
          {data ? (
            <>
              <div className="kpis">
                {data.kpis.map((kpi) => <KpiTile key={kpi.key} label={kpi.label} value={format.compact(kpi.metric.value)} change={changeText(kpi.metric.change)} />)}
              </div>
              <div className="cols">
                <div className="col">
                  {data.callout ? (
                    <div className="highlight">
                      <Icon name="trend" size={20} color="var(--accent)" />
                      <div className="stack-xs grow" style={{ gap: 4 }}>
                        <span className="small-strong">{data.callout.title}</span>
                        <span className="caption">{data.callout.body}</span>
                      </div>
                    </div>
                  ) : null}
                  {data.weekly.length ? (
                    <Card big>
                      <div className="card-head">
                        <span className="small-strong">Streams per week, {data.channelLabel.toLowerCase()}</span>
                        <Legend you="You" compare={`Your ${data.weekly.length}-week average`} />
                      </div>
                      <LineChart you={data.weekly.map((w) => w.you)} compare={data.weekly.map((w) => w.average)} labels={data.weekly.map((w) => w.week)} names={['You', `Your ${data.weekly.length}-week average`]} />
                      {data.weeklyAnnotation ? <p className="caption warning">{data.weeklyAnnotation}</p> : null}
                    </Card>
                  ) : null}
                  <Card big>
                    <CardHead display title="Top songs" right={<span className="micro">{data.channelLabel} · 28 days</span>} />
                    {data.topSongs.length === 0 ? <p className="caption">No songs in this window.</p> : null}
                    <div className="stack-xs" style={{ gap: 4 }}>
                      {data.topSongs.map((song) => {
                        const delta = changeText(song.changePct);
                        const tone = changeTone(delta);
                        return (
                          <button type="button" key={song.trackId} className="media-row" onClick={() => navigate(`/songs/${song.trackId}`)}>
                            <span className="art"><Icon name="music" size={16} /></span>
                            <span className="stack-xs grow">
                              <span className="small-strong">{song.title}</span>
                              <span className="micro">{song.releasedLabel}</span>
                            </span>
                            <span className="value">
                              <span className="small-strong">{format.compact(song.plays)}</span>
                              {delta ? <span className={`micro ${tone === 'muted' ? '' : tone}`}>{delta}</span> : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                </div>
                <div className="col">
                  <Card>
                    <CardHead display title="Top listener cities" />
                    {data.topCities.length === 0 ? <p className="caption">No city data for this channel yet.</p> : null}
                    {data.topCities.map((city) => (
                      <ShareRow key={city.city} label={city.city} pct={city.sharePct} value={`${Math.round(city.sharePct)}% · ${format.compact(city.listeners)}`} />
                    ))}
                    <p className="micro">{data.citiesSource}</p>
                  </Card>
                  {channel === 'all' && data.channelShare.length ? (
                    <Card>
                      <CardHead display title="Share by channel" />
                      {data.channelShare.map((share) => <ShareRow key={share.channel} label={share.label} pct={share.sharePct} />)}
                    </Card>
                  ) : null}
                  <AiCard title={data.whatChanged.label === 'AI read' ? 'What changed this month' : data.whatChanged.label} bullets={data.whatChanged} source={data.source} />
                </div>
              </div>
              <SignOutLink />
            </>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}

function AiCard({ title, bullets, source }: { title: string; bullets: AiBullets; source?: string }) {
  return (
    <Card>
      <div className="card-head">
        <span className="caption">{title}</span>
        {bullets.ai ? <AiTag /> : null}
      </div>
      <ul className="bullets">{bullets.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
      {source ? <p className="micro subtle">{source}</p> : null}
    </Card>
  );
}

/** S5 Song detail (Figma phone 52:1018, desktop 50:412). */
export function SongPage() {
  const { id = '' } = useParams();
  const api = useApi();
  const song = useQuery({ queryKey: qk.artist.song(id), queryFn: () => api.artist.song(id) });
  const data = song.data;
  return (
    <Shell tabs={false}>
      <div className="page">
        <ScreenState loading={song.isLoading} error={song.isError ? errorText(song.error) : null} onRetry={() => { void song.refetch(); }}>
          {data ? (
            <>
              <PageHead title={data.title} sub={data.subtitle} demo={data.demoData} left={<BackButton fallback="/performance" />} />
              <div className="kpis">
                {data.kpis.map((kpi) => {
                  const change = changeText(kpi.metric.change);
                  return <KpiTile key={kpi.key} label={kpi.label} value={format.compact(kpi.metric.value)} change={kpi.sub ? null : change} sub={kpi.sub} />;
                })}
              </div>
              <div className="cols">
                <div className="col">
                  {data.daily.length ? (
                    <Card big>
                      <div className="card-head">
                        <span className="small-strong">Daily plays since release</span>
                        <Legend you={data.title} compare={data.previousReleaseTitle ? `"${data.previousReleaseTitle}" at the same age` : null} />
                      </div>
                      <LineChart
                        you={data.daily.map((d) => d.plays)}
                        compare={data.previousReleaseTitle ? data.daily.map((d) => d.previousRelease) : undefined}
                        labels={data.daily.map((d) => d.label)}
                        names={[data.title, data.previousReleaseTitle ? `"${data.previousReleaseTitle}" at the same age` : undefined]}
                      />
                      {data.annotation ? <p className="caption warning">{data.annotation}</p> : null}
                    </Card>
                  ) : null}
                  {data.spotifySources.length || data.playlists.length ? (
                    <div className="cols halves">
                      {data.spotifySources.length ? (
                        <Card>
                          <CardHead display title="Where Spotify streams come from" />
                          {data.spotifySources.map((s) => <ShareRow key={s.label} label={s.label} pct={s.sharePct} />)}
                        </Card>
                      ) : null}
                      {data.playlists.length ? (
                        <Card>
                          <CardHead display title="Playlists you're on" />
                          {data.playlists.map((list) => (
                            <div key={list.name} className="stack-xs">
                              <span className="small-strong">{list.name}</span>
                              <span className="micro">{list.kind}{list.detail ? ` · ${list.detail}` : ''}</span>
                            </div>
                          ))}
                        </Card>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <div className="col">
                  {data.shazamCities.length ? (
                    <Card>
                      <CardHead display title="Shazams by city" />
                      {(() => {
                        const top = Math.max(...data.shazamCities.map((c) => c.count), 1);
                        return data.shazamCities.map((city) => {
                          const delta = changeText(city.changePct);
                          return <ShareRow key={city.city} label={city.city} pct={(city.count / top) * 100} value={`${format.compact(city.count)}${delta ? ` · ${delta}` : ''}`} />;
                        });
                      })()}
                      <p className="micro">Shazam counts by city. This is not where ticket buyers live.</p>
                    </Card>
                  ) : null}
                  {data.tiktok ? (
                    <Card>
                      <CardHead display title="On TikTok" />
                      <p className="small">{data.tiktok.body}</p>
                      <p className="micro">{data.tiktok.source}</p>
                    </Card>
                  ) : null}
                  <AiCard title="What the numbers say" bullets={data.whatTheNumbersSay} source={data.source} />
                </div>
              </div>
            </>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}
