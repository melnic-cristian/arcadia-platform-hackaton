import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { Clip } from '@contracts/footage';
import { errorText, useApi } from '../lib/api';
import { BackButton, Shell, SignOutLink } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { AiTag, Button, Card, EmptyCard, Overline, PageHead, ScreenState, useIsPhone } from '../ui/ui';

/**
 * S7 Footage (Figma phone 53:940 + 53:1031, desktop 50:792).
 * Desktop: shows · clip grid · preview in one page. Phone: shows → grid → clip as separate pages.
 */
export function FootagePage() {
  const { showId, mediaId } = useParams();
  const phone = useIsPhone();
  const api = useApi();
  const navigate = useNavigate();
  const shows = useQuery({ queryKey: qk.footage.artistShows, queryFn: () => api.footage.artistShows() });

  if (phone && showId) return mediaId ? <PhoneClip showId={showId} mediaId={mediaId} /> : <PhoneShow showId={showId} />;

  const selectedShow = showId ?? (phone ? undefined : shows.data?.shows[0]?.showId);
  return (
    <Shell>
      <div className="page">
        <PageHead title="Footage" sub="Clips from your shows, cut by the label's footage pipeline" demo />
        <ScreenState
          loading={shows.isLoading}
          error={shows.isError ? errorText(shows.error) : null}
          onRetry={() => { void shows.refetch(); }}
          empty={!shows.data?.shows.length ? <EmptyCard title="No footage yet" body="Clips from your first label show land here." /> : undefined}
        >
          <div className="footage-layout">
            <div className="stack-sm">
              <Overline>Shows</Overline>
              {shows.data?.shows.map((show) => (
                <button
                  type="button"
                  key={show.showId}
                  className={`show-item ${show.showId === selectedShow ? 'selected' : ''}`}
                  onClick={() => navigate(`/footage/${show.showId}`)}
                >
                  <span className="small-strong">{show.label}</span>
                  <span className={`micro ${show.isNew ? 'accent' : ''}`}>{show.clips} clips{show.isNew ? ' · new' : ''}</span>
                </button>
              ))}
              <SignOutLink />
            </div>
            {selectedShow && !phone ? <DesktopShow showId={selectedShow} mediaId={mediaId} /> : null}
          </div>
        </ScreenState>
      </div>
    </Shell>
  );
}

function DesktopShow({ showId, mediaId }: { showId: string; mediaId?: string }) {
  const api = useApi();
  const navigate = useNavigate();
  const show = useQuery({ queryKey: qk.footage.artistShow(showId), queryFn: () => api.footage.artistShow(showId) });
  const data = show.data;
  const selected = data?.clips.find((c) => c.mediaId === mediaId) ?? data?.clips[0];
  return (
    <ScreenState loading={show.isLoading} error={show.isError ? errorText(show.error) : null} onRetry={() => { void show.refetch(); }}>
      {data ? (
        <>
          <div className="stack">
            <div className="card-head">
              <h3 className="h3">{data.label}</h3>
              <span className="row micro" style={{ gap: 6 }}><AiTag />Best moments picked by AI · {data.clips.length} clips</span>
            </div>
            {data.clips.length === 0 ? <EmptyCard title="No clips yet" body="Clips appear here after the show is filmed." /> : null}
            <div className="clips">
              {data.clips.map((clip) => (
                <ClipTile key={clip.mediaId} clip={clip} selected={clip.mediaId === selected?.mediaId} onOpen={() => navigate(`/footage/${data.showId}/clip/${clip.mediaId}`, { replace: true })} />
              ))}
            </div>
          </div>
          {selected ? <div className="preview panel"><Preview clip={selected} showLabel={data.label} privacyNote={data.privacyNote} /></div> : null}
        </>
      ) : null}
    </ScreenState>
  );
}

function ClipTile({ clip, selected, onOpen }: { clip: Clip; selected?: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="clip" onClick={onOpen}>
      <span className={`thumb ${selected ? 'selected' : ''}`}>
        {clip.posterUrl ? <img src={clip.posterUrl} alt="" /> : null}
        {clip.readyToPost ? <span className="ready">Ready to post</span> : null}
        <span className="play"><Icon name="play" color="var(--text)" /></span>
        {clip.durationLabel ? <span className="duration">{clip.durationLabel}</span> : null}
      </span>
      <span className="caption text">{clip.title}</span>
      <span className="micro">{[clip.aspect, clip.resolution].filter(Boolean).join(' · ')}</span>
    </button>
  );
}

function Preview({ clip, showLabel, privacyNote }: { clip: Clip; showLabel: string; privacyNote: string }) {
  const [copied, setCopied] = useState(false);
  const meta = [clip.durationLabel, clip.aspect, clip.resolution, clip.camera, showLabel].filter(Boolean).join(' · ');
  async function copy() {
    try {
      await navigator.clipboard.writeText(clip.title);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <Card>
      <div className="thumb tall" style={{ borderRadius: 10 }}>
        {clip.url
          ? <video key={clip.mediaId} src={clip.url} poster={clip.posterUrl ?? undefined} controls playsInline />
          : (
            <>
              {clip.posterUrl ? <img src={clip.posterUrl} alt="" /> : null}
              <Icon name="play" size={28} color="var(--text)" />
            </>
          )}
      </div>
      <span className="small-strong">{clip.title}</span>
      <span className="micro">{meta}</span>
      <div className="preview-actions">
        {clip.url
          ? <a className="btn" href={clip.url} download><Icon name="download" size={16} />Download</a>
          : <Button disabled><Icon name="download" size={16} />Download</Button>}
        <Button variant="secondary" onClick={() => { void copy(); }}><Icon name="copy" size={16} />{copied ? 'Copied' : 'Copy caption'}</Button>
      </div>
      {clip.url ? null : <p className="micro">Preview only. The file is still processing.</p>}
      <p className="row top micro" style={{ gap: 6 }}><Icon name="shield" size={13} />{privacyNote}</p>
    </Card>
  );
}

function PhoneShow({ showId }: { showId: string }) {
  const api = useApi();
  const navigate = useNavigate();
  const show = useQuery({ queryKey: qk.footage.artistShow(showId), queryFn: () => api.footage.artistShow(showId) });
  const data = show.data;
  return (
    <Shell tabs={false}>
      <div className="page">
        <ScreenState loading={show.isLoading} error={show.isError ? errorText(show.error) : null} onRetry={() => { void show.refetch(); }}>
          {data ? (
            <>
              <PageHead title={data.label} sub={`${data.aiPicked} picked to post`} left={<BackButton fallback="/footage" />} />
              {data.clips.length === 0 ? <EmptyCard title="No clips yet" body="Clips appear here after the show is filmed." /> : null}
              <div className="clips">
                {data.clips.map((clip) => <ClipTile key={clip.mediaId} clip={clip} onOpen={() => navigate(`/footage/${data.showId}/clip/${clip.mediaId}`)} />)}
              </div>
              <p className="micro">{data.privacyNote}</p>
            </>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}

function PhoneClip({ showId, mediaId }: { showId: string; mediaId: string }) {
  const api = useApi();
  const show = useQuery({ queryKey: qk.footage.artistShow(showId), queryFn: () => api.footage.artistShow(showId) });
  const clip = show.data?.clips.find((item) => item.mediaId === mediaId);
  return (
    <Shell tabs={false}>
      <div className="page">
        <ScreenState
          loading={show.isLoading}
          error={show.isError ? errorText(show.error) : null}
          onRetry={() => { void show.refetch(); }}
          empty={!show.isLoading && !clip ? <EmptyCard title="Clip not found" body="It may have been removed." /> : undefined}
        >
          {clip && show.data ? (
            <>
              <BackButton fallback={`/footage/${showId}`} />
              <Preview clip={clip} showLabel={show.data.label} privacyNote={show.data.privacyNote} />
            </>
          ) : null}
        </ScreenState>
      </div>
    </Shell>
  );
}
