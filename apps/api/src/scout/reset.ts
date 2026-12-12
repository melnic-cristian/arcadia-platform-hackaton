import type { Q } from '../core/db';
import { registerBadge, registerResetHook } from '../platform/registries';
import { db } from '../core/db';
import { restoreState } from './personas';
import { spikeSince } from './prospects';

/** Scout side of demo reset (BUILD-PLAN §6). Runs after Management's, which removes events made for a new signing. */
async function reset(q: Q): Promise<void> {
  // Un-sign: artists created by "Mark as signed" go, with their invite, steps, connections and Artist app user.
  const made = (await q.query<{ id: string }>(`select a.id from artists a where not a.is_seed and a.source_prospect_id is not null`)).map((a) => a.id);
  if (made.length) {
    await q.exec(`delete from users where artist_id = any($1::uuid[]) and role = 'artist' and not is_seed`, [made]);
    await q.exec(`delete from artists where id = any($1::uuid[])`, [made]);
  }
  await q.exec(`delete from scout_prospects where added_via = 'link' and not is_seed`);
  // Prospects from the real pool: out of the pipeline, their notes gone.
  await q.exec(`delete from scout_log where prospect_id in (select id from scout_prospects where not is_seed)`);
  await q.exec(`update scout_prospects set stage = null, stage_since = null, owner_user_id = null, signed_artist_id = null, signed_at = null, deal = null, score_at_signing = null
                where not is_seed and stage is not null`);
  await q.exec(`update scout_spikes set logged_at = null, logged_by = null where logged_at is not null`);
  await restoreState(q);
}

registerResetHook({ name: 'scout', order: 60, run: reset });
registerBadge('scout', 'spikesToday', async () =>
  (await db.one<{ n: number }>(`select count(*)::int as n from scout_spikes where detected_at >= $1::timestamptz and logged_at is null`, [spikeSince()]))?.n ?? 0);
