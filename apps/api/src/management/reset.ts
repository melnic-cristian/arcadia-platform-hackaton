import type { Q } from '../core/db';
import { registerResetHook } from '../platform/registries';

/** Brings the Management data back to the seed (BUILD-PLAN §6). Seeded rows are never touched. */
async function reset(q: Q): Promise<void> {
  // Campaigns made in the app and everything they wrote.
  await q.exec(`delete from order_addons where order_id in (select id from orders where not is_seed and campaign_id is not null)`);
  await q.exec(`delete from tickets where order_id in (select id from orders where not is_seed and campaign_id is not null)`);
  await q.exec(`delete from orders where not is_seed and campaign_id is not null`);
  await q.exec(`delete from fan_notifications where not is_seed and (campaign_id is not null or kind in ('offer', 'push', 'show'))`);
  await q.exec(`delete from campaigns where not is_seed`); // cascades to offers, recipients, campaign events
  await q.exec(`delete from news_watches`);
  // Templates: seeded ones go back to their snapshot, others are removed.
  await q.exec(`delete from action_templates where not is_seed`);
  await q.exec(
    `update action_templates set name = seed_snapshot->>'name', type = seed_snapshot->>'type', enabled = true, triggers = seed_snapshot->'triggers',
            audience = seed_snapshot->'audience', offer = nullif(seed_snapshot->'offer', 'null'::jsonb), message = seed_snapshot->'message',
            guardrails = seed_snapshot->'guardrails', updated_at = null, deleted_at = null
     where is_seed and seed_snapshot is not null and (updated_at is not null or deleted_at is not null or not enabled)`,
  );
  // Events and calendar entries created with Add event; edits to seeded calendar entries.
  await q.exec(`delete from orders where event_id in (select id from events where not is_seed)`);
  await q.exec(`delete from events where not is_seed`); // cascades to its schedule row and tickets
  await q.exec(`delete from artist_schedule where not is_seed`);
  await q.exec(
    `update artist_schedule set title = seed_snapshot->>'title', set_time = seed_snapshot->>'set_time', day_plan = seed_snapshot->'day_plan',
            contacts = seed_snapshot->'contacts', riders = seed_snapshot->'riders', updated_at = null
     where is_seed and seed_snapshot is not null and updated_at is not null`,
  );
}

registerResetHook({ name: 'management', order: 50, run: reset });
