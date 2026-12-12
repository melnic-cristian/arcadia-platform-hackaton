import { useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import type { PipelineCard as Card, Stage } from '@contracts/scout';
import {
  confidenceText, contactIcon, dayMonth, errorText, growthText, metaLine, MOVABLE_STAGES, scoreText, STAGE_LABEL,
} from '@shared/copy';
import { useApi } from '../lib/api';
import { useScoutAction } from '../lib/actions';
import { Icon } from '../ui/icons';
import { Shell } from '../ui/Shell';
import { Avatar, Button, CloseButton, copyText, Drawer, EmptyCard, Overline, PageHead, ScoreBox, ScreenState, useIsPhone } from '../ui/ui';
import { AddArtistDialog, OutreachDialog, SignDialog } from './dialogs';

const COLUMNS: Stage[] = ['discovered', 'contacted', 'negotiating', 'signed'];

export function PipelinePage() {
  const api = useApi();
  const phone = useIsPhone();
  const [params, setParams] = useSearchParams();
  const cardId = params.get('card');
  const [adding, setAdding] = useState(false);
  const [phoneStage, setPhoneStage] = useState<Stage | null>(null);
  const board = useQuery({ queryKey: qk.scout.pipeline, queryFn: () => api.scout.pipeline() });
  const columns = COLUMNS.map((stage) => ({ stage, cards: board.data?.columns.find((c) => c.stage === stage)?.cards ?? [] }));
  const openCard = (id: string | null) => setParams(id ? { card: id } : {}, { replace: !id });
  const firstFilled = columns.find((c) => c.cards.length && c.stage !== 'signed')?.stage ?? 'discovered';
  const activeStage = phoneStage ?? (cardId ? columns.find((c) => c.cards.some((x) => x.id === cardId))?.stage : null) ?? firstFilled;

  return (
    <Shell>
      <div className="page">
        <PageHead
          title="Pipeline"
          sub={board.data ? `${board.data.total} ${board.data.total === 1 ? 'artist' : 'artists'} · move cards as conversations progress` : 'Move cards as conversations progress'}
          demo={columns.some((c) => c.cards.some((x) => x.demo))}
          right={<Button variant="secondary" icon="plus" onClick={() => setAdding(true)}>{phone ? 'Add' : 'Add artist'}</Button>}
        />
        <ScreenState loading={board.isPending} error={board.isError ? errorText(board.error) : null} onRetry={() => { void board.refetch(); }}>
          {board.data && board.data.total === 0 ? (
            <EmptyCard title="The pipeline is empty" body="Add an artist from Discover or paste a profile link to start a card." action={<Button className="inline" size="sm" onClick={() => setAdding(true)}>Add artist</Button>} />
          ) : phone ? (
            <>
              <div className="chips scroll">
                {columns.map((c) => <button key={c.stage} type="button" className={`chip ${activeStage === c.stage ? 'on' : ''}`} onClick={() => setPhoneStage(c.stage)}><span className="chip-main">{STAGE_LABEL[c.stage]} {c.cards.length}</span></button>)}
              </div>
              {[activeStage, ...COLUMNS.filter((s) => s !== activeStage)].map((stage, i) => {
                const cards = columns.find((c) => c.stage === stage)!.cards;
                if (!cards.length) return i === 0 ? <p key={stage} className="caption">No artists in {STAGE_LABEL[stage]}.</p> : null;
                return (
                  <div key={stage} className="stack-sm">
                    {i > 0 ? <Overline>{STAGE_LABEL[stage]}</Overline> : null}
                    {cards.map((c) => <PipelineCard key={c.id} card={c} selected={c.id === cardId} onOpen={() => openCard(c.id)} />)}
                  </div>
                );
              })}
            </>
          ) : (
            <div className="board">
              {columns.map((c) => (
                <div key={c.stage} className="column">
                  <div className="column-head">
                    <span className={`small-strong ${c.stage === 'signed' ? 'good' : ''}`}>{STAGE_LABEL[c.stage]}</span>
                    <span className="micro">{c.cards.length}</span>
                  </div>
                  {c.cards.map((card) => <PipelineCard key={card.id} card={card} selected={card.id === cardId} onOpen={() => openCard(card.id)} />)}
                </div>
              ))}
            </div>
          )}
        </ScreenState>
      </div>
      {cardId ? <CardDrawer id={cardId} onClose={() => openCard(null)} /> : null}
      {adding ? <AddArtistDialog onClose={() => setAdding(false)} onAdded={(id) => openCard(id)} /> : null}
    </Shell>
  );
}

/** Figma Shared/Pipeline card (33:225). */
function PipelineCard({ card, selected, onOpen }: { card: Card; selected: boolean; onOpen: () => void }) {
  const growth = growthText(card);
  const signed = card.stage === 'signed';
  return (
    <button type="button" className={`pcard ${selected ? 'selected' : ''}`} onClick={onOpen}>
      <div className="top">
        <Avatar initials={card.initials} size={32} />
        <div className="grow stack-xs">
          <span className="small-strong">{card.pseudonym}</span>
          <span className="micro">{metaLine(card)}</span>
        </div>
        <ScoreBox score={signed ? '—' : scoreText(card.score)} muted />
      </div>
      <span className="micro text">{card.lastActivity}</span>
      <div className="row between">
        {signed ? (
          <span className="pcard-growth growth"><Icon name="trend" size={12} />Now tracked in Management</span>
        ) : growth ? (
          <span className="growth"><Icon name="trend" size={12} />{growth} {card.growthLabel}</span>
        ) : <span />}
        {!signed ? <span className="micro">{card.daysInStage ? `${card.daysInStage} d in stage` : 'today'}</span> : null}
      </div>
    </button>
  );
}

/** Figma 35:1156 / 38:1850. Stage, the scout's log, a note, likely contacts and the outreach record. */
function CardDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const api = useApi();
  const navigate = useNavigate();
  const detail = useQuery({ queryKey: qk.scout.card(id), queryFn: () => api.scout.card(id) });
  const [note, setNote] = useState('');
  const [dialog, setDialog] = useState<'sign' | 'outreach' | null>(null);
  const setStage = useScoutAction((a, stage: (typeof MOVABLE_STAGES)[number] | null) => a.scout.setStage(id, { stage }), (_, stage) => { if (!stage) onClose(); });
  const addNote = useScoutAction((a, text: string) => a.scout.addNote(id, { note: text }), () => setNote(''));
  const card = detail.data?.card;
  const signed = card?.stage === 'signed';

  const submitNote = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && note.trim() && !addNote.isPending) addNote.mutate(note.trim());
  };

  return (
    <Drawer onClose={onClose}>
      <ScreenState loading={detail.isPending} error={detail.isError ? errorText(detail.error) : null} onRetry={() => { void detail.refetch(); }}>
        {card && detail.data ? (
          <>
            <div className="row">
              <Avatar initials={card.initials} size={40} />
              <div className="grow stack-xs">
                <h2 className="h2">{card.pseudonym}</h2>
                <span className="caption">{[metaLine(card), card.score != null && !signed ? `score ${scoreText(card.score)}` : null].filter(Boolean).join(' · ')}</span>
              </div>
              <CloseButton onClick={onClose} />
            </div>

            <div className="stack-sm">
              <Overline>Stage</Overline>
              <div className="segmented">
                {MOVABLE_STAGES.map((s) => (
                  <button key={s} type="button" className={card.stage === s ? 'on' : ''} disabled={signed || setStage.isPending} onClick={() => card.stage !== s && setStage.mutate(s)}>{STAGE_LABEL[s]}</button>
                ))}
                <button type="button" className={signed ? 'on' : ''} disabled={signed} onClick={() => setDialog('sign')}>Signed</button>
              </div>
            </div>

            <div className="sub-card" style={{ gap: 10 }}>
              <Overline>Your log</Overline>
              {detail.data.log.length ? (
                <div className="log">
                  {detail.data.log.map((l) => (
                    <div key={l.id} style={{ display: 'contents' }}>
                      <span className="when">{dayMonth(l.at)}</span>
                      <span className="what">{l.text}{l.fromDisco ? <span className="micro purple"> · from Disco</span> : null}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="caption">Nothing logged yet.</p>}
              {!signed ? (
                <label className="search" style={{ width: '100%' }}>
                  <input value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={submitNote} placeholder="Add a note…" maxLength={1000} aria-label="Add a note" />
                  {note.trim() ? <button type="button" className="link" disabled={addNote.isPending} onClick={() => addNote.mutate(note.trim())}>Save</button> : null}
                </label>
              ) : null}
            </div>

            <div className="sub-card" style={{ gap: 10 }}>
              <Overline>Likely contact methods</Overline>
              {detail.data.contacts.length ? detail.data.contacts.map((c) => (
                <div key={`${c.kind}-${c.display}`} className="contact">
                  <Icon name={contactIcon(c.kind)} size={16} />
                  <div className="grow stack-xs">
                    <span className="small-strong">{c.display}</span>
                    <span className="micro">{c.source} · {confidenceText(c.confidence).toLowerCase()}</span>
                  </div>
                  <button type="button" className="icon-btn ghost" aria-label={`Copy ${c.label}`} onClick={() => copyText(c.display)}><Icon name="copy" size={14} /></button>
                </div>
              )) : <p className="caption">No public contact found yet.</p>}
              {!signed ? <button type="button" className="link" onClick={() => setDialog('outreach')}><Icon name="pencil" size={12} />Log outreach…</button> : null}
            </div>

            <div className="foot">
              <Button variant="secondary" onClick={() => navigate(`/artists/${card.id}`)}>Open profile</Button>
              {signed
                ? <Button onClick={() => navigate('/signed')}>Open in Signed</Button>
                : <Button icon="check" onClick={() => setDialog('sign')}>Mark as signed</Button>}
            </div>
            {!signed ? <button type="button" className="caption danger" style={{ alignSelf: 'center' }} disabled={setStage.isPending} onClick={() => setStage.mutate(null)}>Remove from pipeline</button> : null}
          </>
        ) : null}
      </ScreenState>
      {card && dialog === 'sign' ? <SignDialog who={card} onClose={() => setDialog(null)} /> : null}
      {card && dialog === 'outreach' ? <OutreachDialog who={card} stage={card.stage} onClose={() => setDialog(null)} /> : null}
    </Drawer>
  );
}
