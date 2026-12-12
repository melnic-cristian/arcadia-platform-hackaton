import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { NewsQuery } from '@contracts/management';
import { errorText, useApi, useToast } from '../lib/api';
import { useFilters } from '../lib/filters';
import { ago, f, num, pct } from '../lib/format';
import { NewsCard, SENTIMENT, cap } from '../ui/blocks';
import { DiscoHost } from '../ui/Disco';
import { FilterBar } from '../ui/Filters';
import { BackButton, Shell } from '../ui/Shell';
import { TopActions } from '../ui/TopBar';
import { Mascot, PageHead, ScreenState, ShareRow } from '../ui/ui';
import { Icon } from '../ui/icons';

type Tone = NonNullable<NewsQuery['tone']>;
const TONES: { key: Tone; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'promo', label: 'Promo opportunity' }, { key: 'positive', label: 'Positive' },
  { key: 'neutral', label: 'Neutral' }, { key: 'negative', label: 'Negative' }, { key: 'risk', label: 'Risk' },
];

/** News, analysed by AI (Figma 14:2209, phone 16:3958). */
export function NewsPage() {
  const api = useApi();
  const flt = useFilters({ period: 'week' });
  const [params, setParams] = useSearchParams();
  const tone = (params.get('tone') as Tone | null) ?? 'all';
  const query = { ...flt.query, tone };
  const q = useQuery({ queryKey: qk.management.news(query), queryFn: () => api.m.news(query) });
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const d = q.data;
  const setTone = (t: Tone) => setParams((p) => { const n = new URLSearchParams(p); if (t === 'all') n.delete('tone'); else n.set('tone', t); return n; }, { replace: true });
  return (
    <Shell>
      <div className="page">
        <PageHead title="News" sub={d ? `${num(d.header.mentions)} mentions · ${d.header.sources} sources${d.header.sourceTypes.length ? `: ${d.header.sourceTypes.join(', ')}` : ''}` : 'Press, radio and social, analysed by AI'} demo={d?.demoData} right={<TopActions />} />
        <FilterBar events={false} defaultPeriod="week" />
        <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
          {d ? (
            <div className="cols">
              <div className="col">
                <div className="tabs">{TONES.map((t) => (
                  <button key={t.key} type="button" className={`tab ${tone === t.key ? 'on' : ''}`} onClick={() => setTone(t.key)}>{t.label} {d.counts[t.key]}</button>
                ))}</div>
                {d.items.length ? d.items.map((n) => <NewsCard key={n.id} n={n} now={opts.data?.now} />) : <div className="card empty"><p className="small" style={{ color: 'var(--muted)' }}>No {tone === 'all' ? '' : `${SENTIMENT[tone as keyof typeof SENTIMENT]?.toLowerCase() ?? ''} `}news in this period.</p></div>}
                {!d.analysis.available ? <p className="caption subtle">AI analysis is off (no API key): summaries are from your data.</p> : d.analysis.running ? <p className="caption subtle">Analysing {d.analysis.total - d.analysis.analysed} new items…</p> : null}
              </div>
              <div className="col">
                <div className="card">
                  <div className="row"><Mascot size={20} /><h3 className="h3 grow">Today’s digest</h3><span className="micro">{d.digest.label}</span></div>
                  <ul className="disco-see" style={{ background: 'none', padding: 0 }}>{d.digest.bullets.map((b) => <li key={b}><Icon name="spark" size={12} /><span>{b}</span></li>)}</ul>
                </div>
                <div className="card">
                  <span className="overline">Tone by artist · {d.filters.label.toLowerCase()}</span>
                  {d.toneByArtist.map((t) => <ShareRow key={t.artist} label={t.artist} pct={t.okPct} value={`${pct(t.okPct)} positive or neutral · ${t.mentions}`} tone={t.okPct < 60 ? 'danger' : 'accent'} />)}
                </div>
              </div>
            </div>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}

/** News detail (Figma 14:2991, phone 16:4233). "Share with the team" is not built: the platform cannot post to channels. */
export function NewsDetailPage() {
  const { id = '' } = useParams();
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: qk.management.newsItem(id), queryFn: () => api.m.newsItem(id) });
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const watch = useMutation({
    mutationFn: () => api.m.watchStory(id),
    onSuccess: (r) => { void qc.invalidateQueries({ queryKey: qk.management.newsItem(id) }); void qc.invalidateQueries({ queryKey: ['management', 'news'] }); toast(r.watched ? 'Watching this story. You get an alert if an outlet picks it up.' : 'No longer watching this story.'); },
  });
  const draft = useMutation({
    mutationFn: (templateId: string) => api.m.draftCampaign({ templateId, alertKey: q.data?.actions.alertKey ?? undefined, artistId: q.data?.item.artistId ?? undefined }),
    onSuccess: (c) => navigate(`/campaigns/${c.id}`),
    onError: (e) => toast(errorText(e)),
  });
  const d = q.data;
  const max = Math.max(1, ...(d?.timeline.points.map((p) => p.n) ?? [1]));
  const sentTone = d ? (d.item.sentiment < -0.1 ? 'danger' : d.item.sentiment > 0.1 ? 'good' : 'muted') : 'muted';
  return (
    <Shell>
      <DiscoHost scope={{ newsId: id }}>
        <div className="page">
          <PageHead left={<BackButton fallback="/news" />} title={d?.item.headline ?? 'News'} sub={d ? `${d.item.source} · first seen ${ago(d.item.publishedAt, opts.data?.now)} ago` : null} right={<TopActions />} />
          <ScreenState loading={q.isPending} error={q.isError ? errorText(q.error) : null} onRetry={() => void q.refetch()}>
            {d ? (
              <div className="cols">
                <div className="col">
                  <div className="card">
                    <div className="row"><span className={`sentiment ${d.item.category}`}><Icon name="spark" size={10} />{SENTIMENT[d.item.category]}</span><span className="caption">{cap(d.item.sourceType)} · {d.item.kind}{d.item.artist ? ` · ${d.item.artist}` : ''}</span></div>
                    <p className="body">“{d.item.body}”</p>
                    <p className="micro" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="globe" size={12} />{[d.item.author, d.item.stat].filter(Boolean).join(' · ')}</p>
                    {d.item.url ? <a className="btn secondary inline" href={d.item.url} target="_blank" rel="noreferrer"><Icon name="external" size={16} />Open original</a> : null}
                  </div>
                  <div className="card selected">
                    <div className="row"><Icon name="spark" size={16} color="var(--accent)" /><h3 className="h3 grow">AI overview</h3><span className="micro">{d.analysis.aiAnalysed ? 'AI read' : 'From your data'}</span></div>
                    {d.analysis.overview.map((b) => <p key={b} className="small" style={{ display: 'flex', gap: 8 }}><Icon name="check" size={14} color="var(--accent)" /><span>{b}</span></p>)}
                  </div>
                  <div className="card">
                    <span className="overline">{d.timeline.title}</span>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 130 }}>
                      {d.timeline.points.map((p, i) => <div key={p.at} title={`${p.n} mentions`} style={{ flex: 1, maxWidth: 24, height: `${Math.max(3, (p.n / max) * 100)}%`, borderRadius: 3, background: i >= d.timeline.points.length * 0.6 && d.trend === 'spreading' ? 'var(--danger)' : 'var(--compare)' }} />)}
                    </div>
                  </div>
                </div>
                <div className="col">
                  <div className="card">
                    <span className="overline">Assessment</span>
                    <div className="stat-row"><span className="small">Sentiment</span><span className={`small-strong ${sentTone}`}>{d.item.sentiment > 0 ? '+' : ''}{d.item.sentiment.toFixed(1)}</span></div>
                    <div className={`bar ${sentTone === 'danger' ? 'danger' : sentTone === 'good' ? 'good' : ''}`}><span style={{ width: `${Math.abs(d.item.sentiment) * 100}%` }} /></div>
                    <div className="stat-row"><span className="caption">Risk level</span><span className={`small ${d.item.risk === 'high' ? 'danger' : d.item.risk === 'medium' ? 'warning' : ''}`}>{cap(d.item.risk)}{d.trend ? ` · ${d.trend}` : ''}</span></div>
                    {d.analysis.likelyImpact ? <div className="stat-row"><span className="caption">Likely impact</span><span className="small" style={{ textAlign: 'right' }}>{d.analysis.likelyImpact}</span></div> : null}
                    <div className="stat-row"><span className="caption">Reach so far</span><span className="small">{d.item.reach != null ? `≈${f.compact(d.item.reach)} people` : d.item.stat}</span></div>
                    <div className="stat-row"><span className="caption">Category</span><span className="small">{SENTIMENT[d.item.category]} · {d.item.kind}</span></div>
                  </div>
                  <div className="card selected">
                    <div className="row"><Mascot size={20} /><h3 className="h3">What you can do here</h3></div>
                    {d.actions.push ? (
                      <button type="button" className="suggestion best" disabled={draft.isPending} onClick={() => draft.mutate(d.actions.push!.templateId)} style={{ textAlign: 'left' }}>
                        <span className="row"><Icon name="send" size={16} color="var(--accent)" /><span className="small-strong">Push an update to {d.item.artist ?? 'the artist'}’s Fan app followers</span></span>
                        <span className="caption">Fan app push to {num(d.actions.followers)} followers · from “{d.actions.push.template}” · Disco drafts the text, you edit and send</span>
                      </button>
                    ) : null}
                    {d.actions.offer ? (
                      <button type="button" className="suggestion" disabled={draft.isPending} onClick={() => draft.mutate(d.actions.offer!.templateId)} style={{ textAlign: 'left' }}>
                        <span className="row"><Icon name="ticket" size={16} /><span className="small-strong">Make an in-app offer</span></span>
                        <span className="caption">From “{d.actions.offer.template}” · you review before it goes out</span>
                      </button>
                    ) : null}
                    <button type="button" className="suggestion" disabled={watch.isPending} onClick={() => watch.mutate()} style={{ textAlign: 'left' }}>
                      <span className="row"><Icon name="eye" size={16} /><span className="small-strong">{d.item.watched ? 'Watching this story' : 'Watch this story'}</span></span>
                      <span className="caption">{d.item.watched ? 'Tap to stop watching' : 'Alert me if a news outlet or radio picks it up'}</span>
                    </button>
                    {draft.isPending ? <p className="micro">Preparing the draft…</p> : null}
                  </div>
                </div>
              </div>
            ) : null}
          </ScreenState>
        </div>
      </DiscoHost>
    </Shell>
  );
}
