import type { SeedModule } from '../src/core/boot';
import { ensureShowcase } from '../src/footage/shows';

const CLIPS: [string, number][] = [
  ['Chorus, full crowd', 42], ['Walk-on', 12], ['Encore', 65], ['Crowd sings the intro', 18], ['Guitar solo close-up', 27],
  ['Thank-you speech', 31], ['Confetti drop', 9], ['Backstage, after the show', 22], ['Opening song, wide', 54], ['Front row', 15],
];

/** Poster tiles for each artist's most recent past show (SEED §11): no files. Plus the showcase show for the live demo. */
export const footageSeed: SeedModule = {
  name: 'footage', version: '1',
  async run(q) {
    await q.exec(`delete from event_media where is_seed`);
    const shows = await q.query<{ id: string; artist_id: string; show_date: string }>(
      `select distinct on (p.artist_id) p.id, p.artist_id, p.show_date::text from past_shows p join artists a on a.id = p.artist_id where a.is_seed and p.venue <> 'Arcadia showcase'
       order by p.artist_id, p.show_date desc`);
    for (const s of shows) {
      for (const [i, [title, seconds]] of CLIPS.entries()) {
        await q.exec(
          `insert into event_media (id, artist_id, past_show_id, kind, title, duration_s, aspect, resolution, camera, ai_pick, ai_rank, ready_to_post, scan_status, captured_at, is_seed)
           values (md5($1)::uuid, $2, $3, 'video', $4, $5, $6, '1080p', $7, $8, $9, $10, 'none', $11::date + interval '21 hours', true)`,
          [`media-${s.id}-${i}`, s.artist_id, s.id, title, seconds, i < 4 ? '9:16' : '16:9', i % 2 === 0 ? 'Main stage cam' : 'Crowd cam', i < 8, i + 1, i === 0, s.show_date]);
      }
    }
    await ensureShowcase(q);
  },
};
