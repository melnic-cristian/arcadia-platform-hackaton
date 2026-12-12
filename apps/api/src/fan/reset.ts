import type { Q } from '../core/db';
import { registerBadge, registerResetHook } from '../platform/registries';
import { unreadCount } from './account';

/** Fan side of demo reset (BUILD-PLAN §6). Runs before Management's, which deletes the campaigns themselves. */
async function reset(q: Q): Promise<void> {
  // Orders placed in the app (tickets and add-on lines go with them). Simulated ones belong to their campaign.
  await q.exec(`delete from orders where not is_seed and not simulated`);
  await q.exec(`update offer_recipients set redeemed_at = null, redeemed_qty = 0 where redeemed_at is not null`);
  await q.exec(`update offers set redeemed = 0 where redeemed <> 0`);
  // Points given by the app.
  await q.exec(
    `update users u set loyalty_points = u.loyalty_points - x.points
     from (select user_id, sum(points)::int as points from loyalty_ledger group by 1) x where x.user_id = u.id`,
  );
  await q.exec(`delete from loyalty_ledger`);
  // Follows: seeded accounts go back to their seeded follows; accounts made today keep theirs.
  await q.exec(`delete from follows f using users u where u.id = f.user_id and u.is_seed and not f.is_seed`);
  await q.exec(`insert into follows (user_id, artist_id, is_seed, created_at) select user_id, artist_id, true, followed_at from follow_removals on conflict do nothing`);
  await q.exec(`delete from follow_removals`);
  await q.exec(`update fan_notifications set read_at = null where is_seed and read_at is not null`);
}

registerResetHook({ name: 'fan', order: 10, run: reset });
// The bell. A manager can sign in to the Fan app too (test sends land in their inbox).
registerBadge('fan', 'inboxUnread', (u) => unreadCount(u.id));
registerBadge('manager', 'inboxUnread', (u) => unreadCount(u.id));
