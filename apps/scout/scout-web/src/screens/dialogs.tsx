import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { OutreachMethod, ProspectRow, Stage } from '@contracts/scout';
import {
  DEALS, DEMO_TODAY, LABEL_MANAGERS, metaLine, MOVABLE_STAGES, OUTREACH, OUTREACH_NOTE, scoreText, stageAfterLabel, type MovableStage,
} from '@shared/copy';
import { useApi } from '../lib/api';
import { useScoutAction } from '../lib/actions';
import { Icon } from '../ui/icons';
import { Avatar, Button, CloseButton, Field, Modal, ScoreBox, Select } from '../ui/ui';

type Who = Pick<ProspectRow, 'id' | 'pseudonym' | 'initials' | 'genre' | 'city'>;

function DialogHead({ who, title, sub, onClose }: { who: Who; title: string; sub: string; onClose?: () => void }) {
  return (
    <div className="row top">
      <Avatar initials={who.initials} size={40} />
      <div className="grow stack-xs">
        <h2 className="h2">{title}</h2>
        <span className="caption">{sub}</span>
      </div>
      {onClose ? <CloseButton onClick={onClose} /> : null}
    </div>
  );
}

/** Figma 35:1407 / 38:1954. One call; the API writes the roster artist, the invite and the onboarding steps. */
export function SignDialog({ who, onClose }: { who: Who; onClose: () => void }) {
  const navigate = useNavigate();
  const [signedOn, setSignedOn] = useState(DEMO_TODAY);
  const [deal, setDeal] = useState(DEALS[0]);
  const [labelManager, setLabelManager] = useState(LABEL_MANAGERS[0]);
  const [inviteEmail, setInviteEmail] = useState('');
  const sign = useScoutAction(
    (api, _: void) => api.scout.sign(who.id, { signedOn, deal, labelManager, inviteEmail: inviteEmail.trim() }),
    () => { onClose(); navigate('/signed'); },
  );
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim());
  const meta = metaLine(who).toLowerCase();

  return (
    <Modal onClose={onClose}>
      <DialogHead who={who} title={`Mark ${who.pseudonym} as signed`} sub="Do this after the contract is signed. The contract itself stays outside the app." />
      <div className="two">
        <Field label="Signed on" type="date" value={signedOn} onChange={setSignedOn} />
        <Select label="Deal" value={deal} options={DEALS.map((d) => ({ key: d, label: d }))} onChange={setDeal} />
        <Select label="Label manager" value={labelManager} options={LABEL_MANAGERS.map((m) => ({ key: m, label: m }))} onChange={setLabelManager} />
        <Field label="Send Artist app invite to" type="email" value={inviteEmail} onChange={setInviteEmail} placeholder="artist@email.com" />
      </div>
      <div className="sub-card">
        <span className="overline">What happens next</span>
        <div className="row"><Icon name="check" size={14} color="var(--good)" /><span className="caption text">Added to the Management roster{meta ? ` as ${meta}` : ''}</span></div>
        <div className="row"><Icon name="check" size={14} color="var(--good)" /><span className="caption text">Artist app invite sent to the address above</span></div>
        <div className="row top"><Icon name="clock" size={14} color="var(--muted)" /><span className="caption text">Streaming numbers start once the artist connects Spotify for Artists in the Artist app</span></div>
        <div className="row"><Icon name="check" size={14} color="var(--good)" /><span className="caption text">Removed from Discover rankings; kept in Signed</span></div>
      </div>
      <div className="modal-actions">
        <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" icon="check" disabled={sign.isPending || !validEmail || !deal || !signedOn} onClick={() => sign.mutate()}>
          {sign.isPending ? 'Signing…' : 'Confirm signing'}
        </Button>
      </div>
    </Modal>
  );
}

/** Figma 41:2119 / 45:2292. A record of contact made outside the app; nothing is sent. */
export function OutreachDialog({ who, stage, onClose }: { who: Who; stage: Stage | null; onClose: () => void }) {
  const [method, setMethod] = useState<OutreachMethod>('youtube_business_email');
  const [date, setDate] = useState(DEMO_TODAY);
  const current = (MOVABLE_STAGES as readonly string[]).includes(stage ?? '') ? (stage as MovableStage) : null;
  const [stageAfter, setStageAfter] = useState<MovableStage>(current && current !== 'discovered' ? current : 'contacted');
  const [note, setNote] = useState('');
  const save = useScoutAction(
    (api, _: void) => api.scout.logOutreach(who.id, { method, date, stageAfter, note: note.trim() || undefined }),
    () => onClose(),
  );

  return (
    <Modal onClose={onClose}>
      <DialogHead who={who} title={`Log outreach · ${who.pseudonym}`} sub={OUTREACH_NOTE} onClose={onClose} />
      <div className="stack-sm">
        <span className="caption">How did you reach out?</span>
        <div className="chips">
          {OUTREACH.map((o) => (
            <span key={o.key} className={`chip ${method === o.key ? 'on' : ''}`}>
              <button type="button" className="chip-main" onClick={() => setMethod(o.key)}>
                {method === o.key ? <Icon name="check" size={12} /> : null}{o.label}
              </button>
            </span>
          ))}
        </div>
      </div>
      <div className="two">
        <Field label="Date" type="date" value={date} onChange={setDate} />
        <Select label="Stage after this" value={stageAfter} options={MOVABLE_STAGES.map((s) => ({ key: s, label: stageAfterLabel(current, s) }))} onChange={setStageAfter} />
      </div>
      <Field label="Note" value={note} onChange={setNote} multiline maxLength={1000} placeholder="What did you send, and what happens next?" />
      <div className="modal-actions">
        <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" icon="check" disabled={save.isPending || !date} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save to log'}</Button>
      </div>
    </Modal>
  );
}

/** Figma 42:2376: find a tracked artist or paste a profile link, then start them in Discovered. */
export function AddArtistDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const api = useApi();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const isLink = /^(https?:\/\/|www\.)|\.(com|ro|md|fm|me|be|ee)\//i.test(text.trim());

  useEffect(() => {
    const t = window.setTimeout(() => setQ(text.trim()), 300);
    return () => window.clearTimeout(t);
  }, [text]);

  const search = useQuery({ queryKey: qk.scout.search(q), queryFn: () => api.scout.search(q), enabled: q.length >= 2 && !isLink });
  const add = useScoutAction((a, id: string) => a.scout.setStage(id, { stage: 'discovered' }), (_, id) => { onAdded(id); onClose(); });
  const track = useScoutAction((a, url: string) => a.scout.track({ url, startIn: 'discovered' }), (res) => {
    if (res.prospect && (res.status === 'tracked' || res.status === 'already_tracked')) { onAdded(res.prospect.id); onClose(); return; }
    setMessage(res.message);
  });

  return (
    <Modal onClose={onClose}>
      <div className="row top">
        <div className="grow stack-xs">
          <h2 className="h2">Add artist to the pipeline</h2>
          <span className="caption">Search the artists we track, or paste a Spotify, YouTube, Deezer or Last.fm link.</span>
        </div>
        <CloseButton onClick={onClose} />
      </div>
      <label className="search" style={{ width: '100%' }}>
        <Icon name={isLink ? 'link' : 'search'} size={16} />
        <input autoFocus value={text} onChange={(e) => { setText(e.target.value); setMessage(null); }} placeholder="Artist name or profile link" />
      </label>
      {isLink ? (
        <Button className="full" disabled={track.isPending} onClick={() => track.mutate(text.trim())}>{track.isPending ? 'Checking the link…' : 'Track this artist'}</Button>
      ) : null}
      {message ? <p className="caption">{message}</p> : null}
      {!isLink && q.length >= 2 ? (
        <div className="stack-sm">
          {search.isPending ? <div className="skeleton" style={{ height: 52 }} /> : null}
          {search.data?.length === 0 ? <p className="caption">No tracked artist matches. Paste a profile link to start tracking them.</p> : null}
          {search.data?.map((r) => (
            <div key={r.id} className="row" style={{ padding: '6px 0' }}>
              <Avatar initials={r.initials} />
              <div className="grow stack-xs">
                <span className="small-strong">{r.pseudonym}</span>
                <span className="micro">{[metaLine(r), r.belowFilters ? 'below your Discover filters' : null].filter(Boolean).join(' · ')}</span>
              </div>
              <ScoreBox score={scoreText(r.score)} />
              {r.inPipeline
                ? <span className="micro subtle">In pipeline</span>
                : <Button size="sm" variant="secondary" disabled={add.isPending} onClick={() => add.mutate(r.id)}>Add</Button>}
            </div>
          ))}
        </div>
      ) : null}
    </Modal>
  );
}
