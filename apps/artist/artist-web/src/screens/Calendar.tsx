import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { ShowDetail } from '@contracts/artist';
import { isHighlightTime, longWhen, showHeading } from '@shared/copy';
import { errorText, useApi } from '../lib/api';
import { BackButton, Shell, SignOutLink } from '../ui/Shell';
import { Icon, dayPlanIcon } from '../ui/icons';
import { Card, EmptyCard, Overline, PageHead, ScreenState, useIsPhone } from '../ui/ui';
import { ScheduleRow } from './Home';

/** S3 Calendar (Figma phone 52:717 + 52:818, desktop 49:411). On desktop the show opens in a side panel; on phones it is its own page (S4). */
export function CalendarPage() {
  const { id } = useParams();
  const phone = useIsPhone();
  const api = useApi();
  const calendar = useQuery({ queryKey: qk.artist.calendar(), queryFn: () => api.artist.calendar() });

  if (id && phone) {
    return (
      <Shell tabs={false}>
        <div className="page"><ShowBody id={id} back /></div>
      </Shell>
    );
  }

  const selectedId = id ?? (phone ? undefined : calendar.data?.months[0]?.items[0]?.id);
  return (
    <Shell>
      <div className="page">
        <PageHead title="Calendar" sub="Your next 12 months · from the label's booking calendar" demo />
        <ScreenState
          loading={calendar.isLoading}
          error={calendar.isError ? errorText(calendar.error) : null}
          onRetry={() => { void calendar.refetch(); }}
          empty={!calendar.data?.months.length ? <EmptyCard title="No shows yet" body="Booked shows appear here with the full day plan." /> : undefined}
        >
          <div className="cols" style={{ ['--side-col' as string]: '370px' }}>
            <div className="col">
              {calendar.data?.months.map((month) => (
                <div key={month.label} className="stack-sm" style={{ gap: 10 }}>
                  <Overline>{month.label}</Overline>
                  {month.items.map((item) => <ScheduleRow key={item.id} item={item} selected={item.id === selectedId} />)}
                </div>
              ))}
              <SignOutLink />
            </div>
            {selectedId ? <div className="col panel hide-phone"><Card><ShowBody id={selectedId} /></Card></div> : null}
          </div>
        </ScreenState>
      </div>
    </Shell>
  );
}

function ShowBody({ id, back }: { id: string; back?: boolean }) {
  const api = useApi();
  const show = useQuery({ queryKey: qk.artist.show(id), queryFn: () => api.artist.show(id) });
  return (
    <ScreenState loading={show.isLoading} error={show.isError ? errorText(show.error) : null} onRetry={() => { void show.refetch(); }}>
      {show.data ? <ShowDetailView show={show.data} back={back} /> : null}
    </ScreenState>
  );
}

function ShowDetailView({ show, back }: { show: ShowDetail; back?: boolean }) {
  const facts = [
    longWhen(show.startsAt),
    show.capacity ? `${show.capacity.toLocaleString('en-US')} capacity` : null,
    show.soldPct != null ? `${Math.round(show.soldPct)}% sold` : null,
  ].filter(Boolean).join(' · ');
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="page-head">
        {back ? <BackButton fallback="/calendar" /> : null}
        <div className="titles" style={{ gap: 2 }}>
          <h2 className="h2">{showHeading(show)}</h2>
          <span className="caption">{facts}</span>
        </div>
      </div>
      <div className="stack">
        <Overline>Day plan</Overline>
        {show.dayPlan.length === 0 ? <p className="caption">No day plan yet.</p> : null}
        {show.dayPlan.map((row) => (
          <div key={`${row.time}-${row.title}`} className="plan-row">
            <span className={`time ${isHighlightTime(row.title) ? 'accent' : ''}`}>{row.time}</span>
            <Icon name={dayPlanIcon(row.title)} size={14} color={isHighlightTime(row.title) ? 'var(--accent)' : undefined} />
            <div className="grow">
              <div className="small-strong">{row.title}</div>
              {row.detail ? <div className="micro">{row.detail}</div> : null}
            </div>
          </div>
        ))}
      </div>
      <div className="cols halves" style={{ gap: 8 }}>
        <div className="sub-card">
          <Overline>Contacts</Overline>
          {show.contacts.length === 0 ? <p className="caption">No contacts yet.</p> : null}
          {show.contacts.map((person) => (
            <div key={`${person.role}-${person.name}`} className="row top">
              <Icon name="phone" size={14} color="var(--muted)" />
              <div className="stack-xs grow">
                <span className="micro">{person.role}</span>
                <span className="small-strong">{person.name}</span>
                {person.phone ? <a className="micro" href={`tel:${person.phone.replace(/\s/g, '')}`}>{person.phone}</a> : null}
              </div>
            </div>
          ))}
        </div>
        <div className="sub-card">
          <Overline>Riders</Overline>
          {show.riders.length === 0 ? <p className="caption">No riders yet.</p> : null}
          {show.riders.map((rider) => {
            const ok = rider.status === 'approved';
            return (
              <div key={rider.kind} className="row top">
                <Icon name={ok ? 'check' : 'warning'} size={14} color={ok ? 'var(--good)' : 'var(--warning)'} />
                <div className="stack-xs grow">
                  <span className="small-strong">{rider.kind.charAt(0).toUpperCase() + rider.kind.slice(1)}</span>
                  {rider.detail ? <span className="micro">{rider.detail}</span> : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="micro">{show.footer}</p>
    </div>
  );
}
