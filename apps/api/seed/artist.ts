import type { SeedModule } from '../src/core/boot';

/** Roster artists have their platforms connected (SEED §2). The profile snapshot is what demo reset restores. */
export const artistSeed: SeedModule = {
  name: 'artist', version: '1',
  async run(q) {
    await q.exec(
      `insert into artist_platform_connections (artist_id, platform, status, handle, connected_at)
       select a.id, p.platform, p.status, case when p.platform = 'youtube' then '@' || replace(a.slug, '-', '') end, a.signed_at
       from artists a cross join (values ('spotify_for_artists', 'connected'), ('youtube', 'connected'), ('apple_music_for_artists', 'connected'), ('tiktok', 'automatic')) as p(platform, status)
       where a.is_seed and a.status = 'roster'
       on conflict (artist_id, platform) do update set status = excluded.status, handle = excluded.handle`);
    await q.exec(`update artists set seed_profile = jsonb_build_object('genre', genre, 'home_city', home_city, 'bio', bio, 'photo_key', photo_key) where is_seed`);
  },
};
