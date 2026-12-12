import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { ArtistNewsDetail, ArtistNewsItem } from '@contracts/artist';
import { TONES, asTone, newsTagTone } from '@shared/copy';
import { errorText, useApi } from '../lib/api';
import { BackButton, Shell, SignOutLink } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { AiTag, Card, EmptyCard, PageHead, ScreenState, useIsPhone } from '../ui/ui';

/** S6 News about you (Figma phone 53:778 + 53:887, desktop 50:592). Read-only: the manager handles replies. */
export function NewsPage() {
  const { id } = useParams();
  const phone = useIsPhone();
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const tone = asTone(params.get('tone'));
  const news = useQuery({ queryKey: qk.artist.news(tone), queryFn: () => api.artist.news(tone) });
  const data = news.data;

  if (id && phone) {
    return (
      <Shell tabs={false}>
        <div className="page"><StoryBody id={id} back /></div>
      </Shell>
    );
  }

  const selectedId = id ?? (phone ? undefined : data?.items[0]?.id);
  return (
    <Shell>
      <div className="page">
        <PageHead title="News about you" sub={data ? `${data.weekCount} mentions this week · collected and sorted by AI` : 'Mentions'} demo />
        <div className="chips" role="tablist">
          {TONES.map((item) => {
            const count = data?.counts[item.id];
            if (item.id !== 'all' && item.id !== tone && !count) return null;
            return (
              <button
                type="button"
                key={item.id}
                role="tab"
                aria-selected={item.id === tone}
                className={`chip ${item.id === tone ? 'on' : ''}`}
                onClick={() => setParams(item.id === 'all' ? {} : { tone: item.id }, { replace: true })}
              >
                {item.label}{count != null ? ` ${count}` : ''}
              </button>
            );
          })}
        </div>
        <ScreenState
          loading={news.isLoading}
          error={news.isError ? errorText(news.error) : null}
          onRetry={() => { void news.refetch(); }}
          empty={data && data.items.length === 0 ? <EmptyCard title="Nothing here" body="No stories in this category." /> : undefined}
        >
          <div className="cols" style={{ ['--side-col' as string]: 'minmax(0, 0.95fr)' }}>
            <div className="col" style={{ gap: 12 }}>
              {data?.items.map((item) => <NewsCard key={item.id} item={item} selected={item.id === selectedId} />)}
              {data ? <p className="micro show-phone">{data.footer}</p> : null}
              <SignOutLink />
            </div>
            {selectedId ? <div className="col panel hide-phone"><Card><StoryBody id={selectedId} /></Card></div> : null}
          </div>
        </ScreenState>
      </div>
    </Shell>
  );
}

function NewsCard({ item, selected }: { item: ArtistNewsItem; selected: boolean }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const qs = params.toString();
  return (
    <Card selected={selected} onClick={() => navigate(`/news/${item.id}${qs ? `?${qs}` : ''}`, { replace: !!selected })}>
      <div className="row">
        <span className={`tag tone-${newsTagTone(item.category)}`}><Icon name="spark" size={11} />{item.categoryLabel}</span>
        <span className="micro grow">{item.sourceType}</span>
        <span className="micro">{item.ageLabel}</span>
      </div>
      <span className="small-strong">{item.headline}</span>
      <span className="ai-line caption"><Icon name="spark" size={12} />AI: {item.aiSummary}</span>
      <span className="row micro" style={{ gap: 6 }}><Icon name="globe" size={12} />{item.source}{item.reachLabel ? ` · ${item.reachLabel}` : ''}</span>
    </Card>
  );
}

function StoryBody({ id, back }: { id: string; back?: boolean }) {
  const api = useApi();
  const story = useQuery({ queryKey: qk.artist.newsItem(id), queryFn: () => api.artist.newsItem(id) });
  return (
    <ScreenState loading={story.isLoading} error={story.isError ? errorText(story.error) : null} onRetry={() => { void story.refetch(); }}>
      {story.data ? <Story data={story.data} back={back} /> : null}
    </ScreenState>
  );
}

function Story({ data, back }: { data: ArtistNewsDetail; back?: boolean }) {
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row">
        {back ? <BackButton fallback="/news" /> : null}
        <span className={`tag tone-${newsTagTone(data.category)}`}><Icon name="spark" size={11} />{data.categoryLabel}</span>
        <span className="micro">{data.sourceType} · {data.ageLabel}</span>
      </div>
      <h2 className="h2">{data.headline}</h2>
      {data.excerpt ? <p className="caption">"{data.excerpt}"</p> : null}
      {data.originalUrl ? (
        <a className="link" href={data.originalUrl} target="_blank" rel="noreferrer"><Icon name="external" size={13} />Open original article · {data.source}</a>
      ) : null}
      <div className="sub-card">
        <div className="card-head">
          <span className="small-strong">{data.overview.label === 'AI read' ? 'AI overview' : data.overview.label}</span>
          {data.overview.ai ? <AiTag /> : null}
        </div>
        {data.overview.bullets.length === 0 ? <p className="caption">No summary yet.</p> : null}
        <ul className="bullets">{data.overview.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
      </div>
      <div className="sub-card" style={{ gap: 8 }}>
        {data.reach != null ? <div className="stat-row"><span className="caption">Reach</span><span className="caption text">{format.compact(data.reach)}</span></div> : null}
        <div className="stat-row"><span className="caption">Sentiment</span><span className="caption text">{data.sentiment.value > 0 ? '+' : ''}{data.sentiment.value.toFixed(1)} · {data.sentiment.label}</span></div>
        <div className="stat-row"><span className="caption">Other outlets</span><span className="caption text">{data.otherOutlets.length}</span></div>
      </div>
      {data.otherOutlets.length ? <p className="micro">Also reported by {data.otherOutlets.join(', ')}.</p> : null}
      <p className="micro">{data.footer}</p>
    </div>
  );
}
