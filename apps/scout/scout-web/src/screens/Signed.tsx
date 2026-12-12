import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { SignedRow } from '@contracts/scout';
import { dayMonthYear, errorText, inviteText, metaLine, signedSub } from '@shared/copy';
import { useApi, useToast } from '../lib/api';
import { useScoutAction } from '../lib/actions';
import { Icon } from '../ui/icons';
import { QR } from '../ui/QR';
import { Shell } from '../ui/Shell';
import { Avatar, Button, copyText, EmptyCard, Overline, PageHead, ScreenState } from '../ui/ui';

export function SignedPage() {
  const api = useApi();
  const list = useQuery({ queryKey: qk.scout.signed, queryFn: () => api.scout.signed() });
  const rows = list.data ?? [];
  const latest = rows.find((r) => r.invite && r.invite.status !== 'accepted') ?? null;

  return (
    <Shell>
      <div className="page">
        <PageHead title="Signed" sub="Artists signed through the scout app" demo />
        <ScreenState loading={list.isPending} error={list.isError ? errorText(list.error) : null} onRetry={() => { void list.refetch(); }}>
          {latest ? <Hero row={latest} /> : null}
          {rows.length ? (
            <div className="stack-sm">
              <Overline>Signed this year</Overline>
              <div className="list-card">
                {rows.map((r) => (
                  <div key={r.prospectId} className="signed-row">
                    <Avatar initials={r.initials} />
                    <div className="grow stack-xs">
                      <span className="small-strong">{r.pseudonym}</span>
                      <span className="micro">{metaLine(r)}</span>
                    </div>
                    <span className="caption hide-phone">{r.scoutName}{r.scoreAtSigning != null ? ` · score ${r.scoreAtSigning} at signing` : ''}</span>
                    <span className="caption text">{dayMonthYear(r.signedAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyCard title="No signings yet" body="When you mark an artist as signed in the pipeline, they show up here with their Artist app invite." />
          )}
        </ScreenState>
      </div>
    </Shell>
  );
}

/** Figma 35:1652: the newest signing, its roster entry, the Artist app invite (link + QR) and streaming status. */
function Hero({ row }: { row: SignedRow }) {
  const toast = useToast();
  const resend = useScoutAction((a, _: void) => a.scout.resendInvite(row.prospectId), () => toast('Invite sent again.'));
  const url = row.invite?.inviteUrl ?? null;
  return (
    <div className="card hero">
      <div className="row">
        <span className="big-check"><Icon name="check" size={22} /></span>
        <div className="grow stack-xs">
          <h2 className="h2">{row.pseudonym} is on the roster</h2>
          <span className="caption">{signedSub(row)}</span>
        </div>
      </div>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div className="sub-card">
          <div className="row"><Icon name="check" size={14} color="var(--good)" /><span className="small-strong">Management roster</span></div>
          <span className="caption">Added · visible to Andrei P. · {row.onboardingDone} of 6 onboarding steps done</span>
        </div>
        <div className="sub-card">
          <div className="row">
            <Icon name={row.invite?.status === 'accepted' ? 'check' : 'clock'} size={14} color={row.invite?.status === 'accepted' ? 'var(--good)' : 'var(--muted)'} />
            <span className="small-strong">Artist app invite</span>
          </div>
          <span className="caption">{inviteText(row)}</span>
          {row.invite?.status !== 'accepted' ? (
            <button type="button" className="link" disabled={resend.isPending} onClick={() => resend.mutate()}>{resend.isPending ? 'Sending…' : 'Resend invite'}<Icon name="external" size={12} /></button>
          ) : null}
        </div>
        <div className="sub-card">
          <div className="row">
            <Icon name={row.streamingData === 'connected' ? 'check' : 'clock'} size={14} color={row.streamingData === 'connected' ? 'var(--good)' : 'var(--muted)'} />
            <span className="small-strong">Streaming data</span>
          </div>
          <span className="caption">{row.streamingData === 'connected' ? 'Connected' : 'Waiting for the artist to connect Spotify for Artists'}</span>
        </div>
      </div>
      {url ? (
        <div className="row top wrap" style={{ gap: 16 }}>
          <QR value={url} />
          <div className="grow stack-sm" style={{ minWidth: 220 }}>
            <span className="small-strong">Open the invite on the artist's phone</span>
            <span className="caption">Scan the code or share the link. It opens the Artist app onboarding.</span>
            <a className="link" href={url} target="_blank" rel="noreferrer" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{url}</a>
            <Button size="sm" variant="secondary" icon="copy" className="inline" onClick={() => { copyText(url); toast('Link copied.'); }}>Copy link</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
