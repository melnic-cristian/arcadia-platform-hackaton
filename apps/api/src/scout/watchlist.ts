import { NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../core/auth';
import { db } from '../core/db';
import { scout } from '../contracts';
import { loadRow, loadRows, METRIC, n, k, periodDays, rowView, scoutBullets, spikeSince } from './prospects';

interface SpikeRow { id: string; prospect_id: string; pseudonym: string; metric: string; delta: number; multiple: number; window_hours: number; facts: Record<string, any>; detected_at: Date; logged_at: Date | null }

const spikeView = (s: SpikeRow): scout.Spike => ({
  id: s.id, prospectId: s.prospect_id, pseudonym: s.pseudonym, metric: s.metric, delta: Number(s.delta), multiple: Number(s.multiple), windowHours: s.window_hours,
  title: `${s.pseudonym} jumped: +${n(Number(s.delta))} ${METRIC[s.metric]?.label ?? s.metric} in ${s.window_hours} h`,
  detectedAt: s.detected_at.toISOString(), loggedAt: s.logged_at?.toISOString() ?? null,
});

async function recentSpikes(where = 'true', params: unknown[] = []): Promise<SpikeRow[]> {
  return db.query<SpikeRow>(
    `select s.id, s.prospect_id, p.pseudonym, s.metric, s.delta, s.multiple, s.window_hours, s.facts, s.detected_at, s.logged_at
     from scout_spikes s join scout_prospects p on p.id = s.prospect_id where ${where} order by s.detected_at desc, s.delta desc`, params);
}

export async function watchlist(user: AuthUser, period: string): Promise<scout.Watchlist> {
  const [rows, spikes, notes] = await Promise.all([
    loadRows(user.id, periodDays(period), 'w.user_id is not null'),
    recentSpikes(`s.detected_at >= $1::timestamptz and exists (select 1 from scout_watchlist w where w.prospect_id = s.prospect_id and w.user_id = $2)`, [spikeSince(), user.id]),
    db.query<{ prospect_id: string; note: string }>(
      `select distinct on (l.prospect_id) l.prospect_id, l.note from scout_log l join scout_watchlist w on w.prospect_id = l.prospect_id and w.user_id = $1
       where l.kind = 'note' and l.note is not null order by l.prospect_id, l.at desc`, [user.id]),
  ]);
  rows.sort((a, b) => Number(spikes.some((s) => s.prospect_id === b.id)) - Number(spikes.some((s) => s.prospect_id === a.id)) || (b.score ?? -1) - (a.score ?? -1));
  return {
    items: rows.map((r) => {
      const s = spikes.find((x) => x.prospect_id === r.id);
      return { ...rowView(r), note: notes.find((x) => x.prospect_id === r.id)?.note ?? null, spike: s ? spikeView(s) : null };
    }),
    spikes: spikes.map(spikeView),
  };
}

export async function setWatching(user: AuthUser, id: string, watching: boolean): Promise<{ watching: boolean }> {
  await loadRow(user.id, id);
  if (watching) await db.exec(`insert into scout_watchlist (user_id, prospect_id) values ($1, $2) on conflict do nothing`, [user.id, id]);
  else await db.exec(`delete from scout_watchlist where user_id = $1 and prospect_id = $2`, [user.id, id]);
  return { watching };
}

/** Disco appears only for a spike. It reads the spike's stored facts and nothing else. */
export async function disco(user: AuthUser, spikeId: string): Promise<scout.ScoutDisco> {
  const [s] = await recentSpikes('s.id = $1', [spikeId]);
  if (!s) throw new NotFoundException('Spike not found');
  const p = await loadRow(user.id, s.prospect_id);
  const f = s.facts ?? {};
  const label = METRIC[s.metric]?.label ?? s.metric;
  const related = ((f.related as { metric: string; delta: number; window?: string }[] | undefined) ?? []).filter((r) => r.delta > 0);
  const facts = [
    `+${n(Number(s.delta))} ${label} in ${s.window_hours} hours, about ${Number(s.multiple).toFixed(1).replace(/\.0$/, '')} times the usual daily gain.`,
    f.trigger ? `It follows ${f.trigger}${f.clipViews ? ` (${k(Number(f.clipViews))} views)` : ''}${f.commentsLanguage ? `; comments are ${f.commentsLanguage}` : ''}. A correlation, not proof.`
      : f.latestRelease ? `The latest release is "${f.latestRelease}".` : '',
    related.length ? `${related.map((r) => `${METRIC[r.metric]?.label ?? r.metric} +${n(r.delta)}${r.window ? ` ${r.window}` : ''}`).join(', ')} at the same time: a correlation, not proof.` : '',
  ];
  const inPipeline = p.stage != null && p.stage !== 'passed' && p.stage !== 'signed';
  const peers = (await loadRows(user.id, 30, `p.id <> $4::uuid and p.stage is distinct from 'signed' and p.stage is distinct from 'passed' and p.score is not null`, [p.id]))
    .sort((a, b) => Number(b.genre === p.genre) - Number(a.genre === p.genre) || Math.abs((a.score ?? 0) - (p.score ?? 0)) - Math.abs((b.score ?? 0) - (p.score ?? 0)))
    .slice(0, 2);
  const actions: scout.ScoutDisco['actions'] = [];
  if (!s.logged_at) actions.push(inPipeline ? { kind: 'log_spike', label: 'Log the spike on the pipeline card' } : { kind: 'add_to_pipeline', label: 'Add to the pipeline and log the spike' });
  if (peers.length) actions.push({ kind: 'compare', label: `Compare with ${peers.map((x) => x.pseudonym).join(' and ')}`, withIds: [p.id, ...peers.map((x) => x.id)] });
  actions.push({ kind: 'open_contacts', label: 'See likely contact methods' });
  return { spikeId: s.id, prospectId: p.id, heading: spikeView(s).title, whatISee: await scoutBullets(facts), actions: actions.slice(0, 3) };
}
