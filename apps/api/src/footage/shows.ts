import { NotFoundException } from '@nestjs/common';
import { db, Q } from '../core/db';
import { seedId } from '../core/ids';
import { fmt } from '../management/filters';
import { teamFanIds } from '../platform/accounts';

// A "show" in footage is a ticketed event or a past show. This file is the one place that resolves either.
export interface Show { id: string; type: 'event' | 'past'; artistId: string; artist: string; venue: string; city: string; date: string; label: string }

const SELECT = `
  select e.id, 'event' as type, e.artist_id, a.name as artist, e.venue, e.city, (e.starts_at at time zone 'Europe/Bucharest')::date::text as date
  from events e join artists a on a.id = e.artist_id where e.deleted_at is null
  union all
  select p.id, 'past', p.artist_id, a.name, p.venue, p.city, p.show_date::text from past_shows p join artists a on a.id = p.artist_id`;

const view = (r: any): Show => ({
  id: r.id, type: r.type, artistId: r.artist_id, artist: r.artist, venue: r.venue, city: r.city, date: r.date,
  label: `${r.artist} live at ${r.venue} · ${r.city} · ${fmt.dayMonth(r.date)} ${String(r.date).slice(0, 4)}`,
});

export async function showsById(ids: string[], q: Q = db): Promise<Show[]> {
  if (!ids.length) return [];
  return (await q.query(`select * from (${SELECT}) s where s.id = any($1::uuid[])`, [ids])).map(view);
}
export async function showOr404(id: string, q: Q = db): Promise<Show> {
  const [s] = await showsById([id], q);
  if (!s) throw new NotFoundException('Show not found');
  return s;
}

/** Shows a fan may be searched in: a valid ticket for the event, or attendance at the past show. Nothing else. */
export const FAN_SHOWS = `
  select t.event_id as show_id from tickets t where t.user_id = $1 and t.status <> 'cancelled'
  union select pa.show_id from past_attendance pa where pa.user_id = $1`;

export const SHOWCASE_ID = seedId('past-show-showcase');

/** The past show the team uploads to on the day, with the team (and the demo fan) as its audience. Safe to run again. */
export async function ensureShowcase(q: Q = db): Promise<void> {
  await q.exec(
    `insert into past_shows (id, artist_id, city, venue, show_date, capacity)
     select $1, a.id, 'București', 'Arcadia showcase', '2026-12-11', 200 from artists a where a.name = 'Mira Vale' on conflict (id) do nothing`, [SHOWCASE_ID]);
  await q.exec(
    `insert into past_attendance (show_id, user_id)
     select $1, u.id from users u where (u.id = any($2::uuid[]) or u.id = $3) and exists (select 1 from past_shows where id = $1) on conflict do nothing`,
    [SHOWCASE_ID, teamFanIds(), seedId('user-fan-demo')]);
}
