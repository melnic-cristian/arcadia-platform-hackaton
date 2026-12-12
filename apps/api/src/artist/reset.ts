import type { Q } from '../core/db';
import { registerResetHook } from '../platform/registries';

/** Artist side of demo reset: seeded artists get their profile and connections back. Signings made today are removed by Scout's hook. */
async function reset(q: Q): Promise<void> {
  await q.exec(
    `update artists set genre = seed_profile->>'genre', home_city = seed_profile->>'home_city', bio = seed_profile->>'bio', photo_key = seed_profile->>'photo_key', app_step = null
     where is_seed and seed_profile is not null`);
  await q.exec(
    `update artist_platform_connections c set status = case when c.platform = 'tiktok' then 'automatic' else 'connected' end
     from artists a where a.id = c.artist_id and a.is_seed and a.status = 'roster'`);
}
registerResetHook({ name: 'artist', order: 70, run: reset });
