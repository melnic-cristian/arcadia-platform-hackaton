import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, qk } from '@client';
import type { ArtistHome, ScheduleItem } from '@contracts/artist';
import {
  badgeLabel, badgeTone, changeText, inDaysLabel, placeTitle, ridersApproved, scheduleMeta, showDateParts, soldLine,
} from '@shared/copy';
import { errorText, useApi, useMe } from '../lib/api';
import { MoreLink, Shell, SignOutLink } from '../ui/Shell';
import { Icon, type IconName } from '../ui/icons';
import { Card, CardHead, EmptyCard, KpiTile, Legend, LineChart, PageHead, ProgressBar, ScreenState, StatusBadge } from '../ui/ui';

/** S1 Home (Figma phone 52:615, desktop 49:164) and A2 first day (53:1244, 51:904). */
export function HomePage() {
  const api = useApi();
  const me = useMe();
  const home = useQuery({ queryKey: qk.artist.home, queryFn: () => api.artist.home() });
  const data = home.data;
  const demo = !data || data.firstDay || data.kpis.some((kpi) => kpi.metric.demo);
  const title = data?.firstDay && me.data ? `Welcome, ${me.data.name}` : data?.greeting ?? '';

  return (
    <Shell>
      <div className="page">
        <ScreenState loading={home.isLoading} error={home.isError ? errorText(home.error) : null} onRetry={() => { void home.refetch(); }}>
          {data ? (
            <>
              <PageHead title={title} sub={data.dateLabel} demo={demo} />
              {data.firstDay ? <FirstDay data={data} /> : <Established data={data} />}
              <SignOutLink />
            </>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}

function FirstDay({ data }: { data: ArtistHome }) {
  return (
    <div className="cols">
      <div className="col">
        {data.kpis.length === 0 ? <EmptyCard title="Your numbers arrive tomorrow" body="First sync runs at 06:00." /> : null}
        {data.nextShow ? <NextShow show={data.nextShow} /> : <EmptyCard title="No shows yet" body="Booked shows appear here with the full day plan." />}
        {data.footage ? <FootageCard footage={data.footage} /> : <EmptyCard title="No footage yet" body="Clips from your first label show land here." />}
      </div>
      <div className="col">
        {data.checklist ? (
          <Card>
            <CardHead title="Getting started" />
            {data.checklist.map((item) => (
              <div key={item.label} className="row">
                <Icon name="check" size={16} color={item.done ? 'var(--good)' : 'var(--subtle)'} />
                <span className="small" style={{ color: item.done ? 'var(--muted)' : 'var(--text)' }}>{item.label}</span>
              </div>
            ))}
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function Established({ data }: { data: ArtistHome }) {
  const navigate = useNavigate();
  const highlight = data.highlight;
  const weeks = data.trend.weeks;
  return (
    <div className="cols">
      <div className="col">
        {data.nextShow ? <NextShow show={data.nextShow} /> : <EmptyCard title="No shows yet" body="Booked shows appear here with the full day plan." />}
        {highlight ? (
          <div className="highlight">
            <Icon name="trend" size={20} color="var(--accent)" />
            <div className="stack-xs grow" style={{ gap: 4 }}>
              <span className="small-strong">{highlight.title}</span>
              <span className="caption">{highlight.body}</span>
              {highlight.trackId ? (
                <button type="button" className="link" style={{ marginTop: 4 }} onClick={() => navigate(`/songs/${highlight.trackId}`)}>
                  See the song<Icon name="chev" size={12} />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        {data.kpis.length ? (
          <div className="kpis">
            {data.kpis.map((kpi) => <KpiTile key={kpi.key} label={kpi.label} value={format.compact(kpi.metric.value)} change={changeText(kpi.metric.change)} />)}
          </div>
        ) : null}
        {weeks.length ? (
          <Card big>
            <div className="card-head">
              <span className="small-strong">Streams, all channels · last {weeks.length} weeks</span>
              <Legend you="You" compare="Your average" />
            </div>
            <LineChart you={weeks.map((w) => w.you)} compare={weeks.map((w) => w.average)} labels={weeks.map((w) => w.week)} />
            {data.trend.annotation ? <p className="caption warning">{data.trend.annotation}</p> : null}
          </Card>
        ) : null}
      </div>
      <div className="col">
        {data.upcoming.length ? (
          <Card>
            <CardHead title="Upcoming shows" />
            <div className="stack-sm" style={{ gap: 6 }}>
              {data.upcoming.slice(0, 3).map((item) => <ScheduleRow key={item.id} item={item} />)}
            </div>
          </Card>
        ) : null}
        {data.news.length ? (
          <Card>
            <CardHead title="About you" right={<MoreLink to="/news">All news</MoreLink>} />
            {data.news.map((item) => (
              <button type="button" key={item.id} className="stack-xs" onClick={() => navigate(`/news/${item.id}`)}>
                <span className="small-strong">{item.headline}</span>
                <span className="micro">{item.source} · {item.ageLabel}</span>
              </button>
            ))}
          </Card>
        ) : null}
        {data.footage ? <FootageCard footage={data.footage} /> : null}
      </div>
    </div>
  );
}

function NextShow({ show }: { show: NonNullable<ArtistHome['nextShow']> }) {
  const date = showDateParts(show.startsAt);
  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', weekday: 'short' }).format(new Date(show.startsAt)).toUpperCase();
  const find = (re: RegExp) => show.dayPlan.find((row) => re.test(row.title))?.time ?? null;
  const facts = [
    show.capacity ? `${show.capacity.toLocaleString('en-US')} capacity` : null,
    show.soldPct != null ? `${Math.round(show.soldPct)}% sold` : null,
  ].filter(Boolean).join(' · ');
  const times: { icon: IconName; label: string; value: string | null; good?: boolean }[] = [
    { icon: 'mic', label: 'Soundcheck', value: find(/soundcheck/i) },
    { icon: 'door', label: 'Doors', value: find(/door/i) },
    { icon: 'clock', label: 'Your set', value: show.setTime ?? find(/your set/i) },
    { icon: 'check', label: 'Riders', value: show.riders.length ? (ridersApproved(show.riders) ? 'Approved' : 'Open items') : null, good: ridersApproved(show.riders) },
  ];
  return (
    <Card strong>
      <CardHead title={`Next show · ${inDaysLabel(show.inDays)}`} right={<MoreLink to={`/calendar/${show.id}`}>Show details</MoreLink>} />
      <div className="row" style={{ gap: 16 }}>
        <div className="date-box big">
          <span className="h1">{date.day}</span>
          <span className="micro">{date.month} · {weekday}</span>
        </div>
        <div className="stack-xs grow" style={{ gap: 4 }}>
          <span className="h2">{placeTitle(show)}</span>
          <span className="caption">{facts || show.dateLabel}</span>
        </div>
      </div>
      <div className="times">
        {times.filter((t) => t.value).map((t) => (
          <div key={t.label} className="stack-xs">
            <span className="l micro"><Icon name={t.icon} size={14} />{t.label}</span>
            <span className={`small-strong ${t.good ? 'good' : ''}`}>{t.value}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function FootageCard({ footage }: { footage: NonNullable<ArtistHome['footage']> }) {
  const navigate = useNavigate();
  return (
    <Card>
      <CardHead title={`New footage · ${footage.showLabel}`} right={<MoreLink to="/footage">{footage.count} clips</MoreLink>} />
      <div className="clips scroll">
        {footage.clips.slice(0, 2).map((clip) => (
          <button type="button" key={clip.id} className="clip" onClick={() => navigate('/footage')}>
            <span className="thumb">
              {clip.thumbUrl ? <img src={clip.thumbUrl} alt="" /> : null}
              <span className="ready">Ready to post</span>
              <span className="play"><Icon name="play" color="var(--text)" /></span>
              {clip.durationS != null ? <span className="duration">{format.duration(clip.durationS)}</span> : null}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

export function ScheduleRow({ item, selected }: { item: ScheduleItem; selected?: boolean }) {
  const navigate = useNavigate();
  const date = showDateParts(item.startsAt);
  return (
    <div
      className={`event-row ${selected ? 'selected' : ''}`}
      role="link"
      tabIndex={0}
      onClick={() => navigate(`/calendar/${item.id}`)}
      onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/calendar/${item.id}`); }}
    >
      <div className="date-box small">
        <span className="h3">{date.day}</span>
        <span className="micro">{date.month}</span>
      </div>
      <div className="info">
        <span className="small-strong">{placeTitle(item)}</span>
        <span className="micro">{scheduleMeta(item)}</span>
        <ProgressBar value={item.soldPct} tone={item.status === 'behind' ? 'warning' : 'accent'} />
        <span className="micro">{soldLine(item)}</span>
      </div>
      <StatusBadge label={badgeLabel(item)} tone={badgeTone(item.status)} />
    </div>
  );
}
