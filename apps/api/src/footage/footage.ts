import { BadRequestException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthUser } from '../core/auth';
import { requireArtistId } from '../core/auth';
import { demoNow } from '../core/clock';
import { db, tx } from '../core/db';
import { decodeImage, deleteObjects, deletePrefix, objectExists, putObject, signedGet, signedPut, storageReady } from '../core/storage';
import { parse } from '../core/validate';
import { artist, footage } from '../contracts';
import { emit } from '../platform/events.service';
import { face, faceReady } from './face-client';
import { FAN_SHOWS, showOr404, showsById } from './shows';

const PRIVACY = 'Crowd faces are blurred unless the fan opted in to the Fan app footage finder.';
const OFF = 'The footage finder is not switched on yet. Try again later.';
const available = (): boolean => storageReady() && faceReady();
const duration = (s: number | null): string | null => (s == null ? null : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

// ---------------------------------------------------------------- fan

async function fanState(userId: string) {
  const u = await db.one<{ footage_opt_in: boolean; face_photo_key: string | null; refs: number }>(
    `select footage_opt_in, face_photo_key, (select count(distinct r.source_key)::int from face_references r where r.user_id = u.id) as refs from users u where u.id = $1`, [userId]);
  return { optIn: Boolean(u?.footage_opt_in), refs: u?.refs ?? 0, photoKey: u?.face_photo_key ?? null };
}

/** Everything we hold about a fan's face: references, matches, cut clips and the selfies themselves. */
async function eraseFace(userId: string): Promise<void> {
  await tx(async (q) => {
    await q.exec(`delete from footage_matches where user_id = $1`, [userId]);
    await q.exec(`delete from face_references where user_id = $1`, [userId]);
    await q.exec(`update users set face_photo_key = null, updated_at = now() where id = $1`, [userId]);
    await q.exec(`delete from fan_notifications where user_id = $1 and kind = 'footage'`, [userId]);
  });
  await deletePrefix(`clips/${userId}/`);
  await deletePrefix(`faces/${userId}/`);
}

export async function setConsent(user: AuthUser, raw: unknown): Promise<{ optIn: boolean }> {
  const { optIn } = parse(footage.ConsentBody, raw);
  await db.exec(`update users set footage_opt_in = $2, footage_opt_in_at = case when $2 then now() else null end, updated_at = now() where id = $1`, [user.id, optIn]);
  // Opting out removes the face data: there is no "paused" state that keeps it.
  if (!optIn) await eraseFace(user.id);
  return { optIn };
}

export async function deleteFace(user: AuthUser): Promise<{ ok: true }> {
  await eraseFace(user.id);
  return { ok: true };
}

/** Tells a fan about matches they have not been told about yet: one inbox item per show, one sync event. */
async function announce(userIds?: string[]): Promise<void> {
  const fresh = await db.query<{ user_id: string; show_id: string; artist_id: string; n: number }>(
    `select m.user_id, coalesce(em.event_id, em.past_show_id) as show_id, em.artist_id, count(*)::int as n
     from footage_matches m join event_media em on em.id = m.media_id
     where m.notified_at is null and not m.hidden and ($1::uuid[] is null or m.user_id = any($1)) group by 1, 2, 3`, [userIds ?? null]);
  if (!fresh.length) return;
  const shows = await showsById([...new Set(fresh.map((f) => f.show_id))]);
  await tx(async (q) => {
    for (const f of fresh) {
      const s = shows.find((x) => x.id === f.show_id);
      const media = await q.one<{ id: string }>(
        `select m.media_id as id from footage_matches m join event_media em on em.id = m.media_id
         where m.user_id = $1 and coalesce(em.event_id, em.past_show_id) = $2 and m.notified_at is null order by m.score desc limit 1`, [f.user_id, f.show_id]);
      await q.exec(
        `insert into fan_notifications (user_id, kind, title, body, artist_id, event_id, media_id) values ($1, 'footage', $2, $3, $4, $5, $6)`,
        [f.user_id, `We found you in ${f.n} moment${f.n === 1 ? '' : 's'}`, s ? `From ${s.artist} live at ${s.venue}` : 'From a show you were at', f.artist_id, s?.type === 'event' ? s.id : null, media?.id ?? null]);
      await emit(q, 'footage.match', { userIds: [f.user_id] }, { showId: f.show_id, count: f.n });
    }
    await q.exec(`update footage_matches set notified_at = now() where notified_at is null and ($1::uuid[] is null or user_id = any($1))`, [userIds ?? null]);
  });
}

/** Shows with media that this fan held a ticket for or attended. */
async function scannableShows(userId: string): Promise<string[]> {
  return (await db.query<{ show_id: string }>(
    `select distinct s.show_id from (${FAN_SHOWS}) s
     where exists (select 1 from event_media em where coalesce(em.event_id, em.past_show_id) = s.show_id and em.storage_key is not null and em.uploaded_at is not null)`, [userId])).map((r) => r.show_id);
}

export async function addFace(user: AuthUser, raw: unknown): Promise<footage.FaceResult> {
  const b = parse(footage.FaceBody, raw);
  const state = await fanState(user.id);
  if (!state.optIn) throw new BadRequestException('Turn on the footage finder first');
  if (!available()) return { enrolled: false, problem: OFF, references: state.refs };
  const img = decodeImage(b.imageBase64, 6 * 1024 * 1024);
  if (!img) throw new BadRequestException('Use a JPEG or PNG photo under 6 MB');
  const key = `faces/${user.id}/${randomUUID()}.${img.ext}`;
  await putObject(key, img.bytes, img.contentType);
  let out: Awaited<ReturnType<typeof face.enroll>>;
  try {
    out = await face.enroll(user.id, [key]);
  } catch {
    await deleteObjects([key]);
    return { enrolled: false, problem: 'We could not check the photo just now. Try again in a minute.', references: state.refs };
  }
  const r = out.results[0];
  if (!r?.ok) {
    // A photo that was not accepted is not kept.
    await deleteObjects([key]);
    return { enrolled: false, problem: r?.problem ?? 'We could not use this photo. Try another one.', references: out.references };
  }
  await db.exec(`update users set face_photo_key = $2, updated_at = now() where id = $1`, [user.id, key]);
  // Look through the fan's shows in the background; the inbox item and the sync event arrive when it is done.
  void (async () => {
    try {
      const shows = await scannableShows(user.id);
      if (!shows.length) return;
      const res = await face.scanUser(user.id, shows);
      console.log(`[footage] scan-user: ${res.matches} matches in ${res.ms} ms`);
      // Media uploaded before anyone could be searched for has now been compared with every enrolled fan who was there.
      await db.exec(
        `update event_media set scan_status = 'done', scanned_at = now() where scan_status = 'none' and uploaded_at is not null and coalesce(event_id, past_show_id) = any($1::uuid[])`, [shows]);
      await announce([user.id]);
      await tx((q) => emit(q, 'footage.scanned', { roles: ['manager'] }, { showIds: shows }));
    } catch {
      console.error('[footage] scan-user failed');
    }
  })();
  return { enrolled: true, problem: null, references: out.references };
}

export async function fanFootage(user: AuthUser): Promise<footage.FanFootage> {
  const state = await fanState(user.id);
  const rows = state.optIn
    ? await db.query(
      `select m.media_id, m.t_start, m.t_end, m.thumb_key, m.clip_key, m.created_at, m.seen_at, em.kind, em.title, em.storage_key, em.thumb_key as media_thumb, coalesce(em.event_id, em.past_show_id) as show_id
       from footage_matches m join event_media em on em.id = m.media_id
       where m.user_id = $1 and not m.hidden and coalesce(em.event_id, em.past_show_id) in (${FAN_SHOWS}) order by m.created_at desc, m.t_start`, [user.id])
    : [];
  const shows = await showsById([...new Set(rows.map((r) => r.show_id as string))]);
  shows.sort((a, b) => b.date.localeCompare(a.date));
  return {
    optIn: state.optIn, enrolled: state.refs > 0, available: available(),
    facePhotoUrl: state.optIn && state.photoKey ? await signedGet(state.photoKey) : null,
    shows: await Promise.all(shows.map(async (s) => ({
      showId: s.id, label: s.label, date: s.date, newCount: rows.filter((r) => r.show_id === s.id && !r.seen_at).length,
      items: await Promise.all(rows.filter((r) => r.show_id === s.id).map(async (r): Promise<footage.FootageItem> => ({
        mediaId: r.media_id, kind: r.kind, title: r.title, tStart: Number(r.t_start), tEnd: Number(r.t_end),
        thumbUrl: await signedGet(r.thumb_key ?? r.media_thumb ?? (r.kind === 'photo' ? r.storage_key : null)),
        // A video match is the cut clip, never the whole recording.
        url: await signedGet(r.kind === 'video' ? r.clip_key : r.storage_key), aiMatched: true, matchedAt: r.created_at.toISOString(), seen: Boolean(r.seen_at),
      }))),
    }))),
  };
}

/** The fan opened a show's moments: they are no longer "new". */
export async function markSeen(user: AuthUser, raw: unknown): Promise<{ ok: true }> {
  const b = parse(footage.SeenBody, raw);
  await db.exec(
    `update footage_matches m set seen_at = now() from event_media em
     where em.id = m.media_id and m.user_id = $1 and m.seen_at is null and coalesce(em.event_id, em.past_show_id) = $2`, [user.id, b.showId]);
  return { ok: true };
}

/** "Not you? Remove this moment": the match is hidden for good and its cut clip deleted. */
export async function hide(user: AuthUser, mediaId: string): Promise<{ ok: true }> {
  const rows = await db.query<{ clip_key: string | null; thumb_key: string | null }>(`select clip_key, thumb_key from footage_matches where media_id = $1 and user_id = $2 and not hidden`, [mediaId, user.id]);
  if (!rows.length) throw new NotFoundException('Moment not found');
  await db.exec(`update footage_matches set hidden = true, clip_key = null, thumb_key = null where media_id = $1 and user_id = $2`, [mediaId, user.id]);
  await deleteObjects(rows.flatMap((r) => [r.clip_key, r.thumb_key]));
  return { ok: true };
}

/** For Fan home: how many moments, and from which show. */
export async function moments(userId: string): Promise<{ count: number; fromLabel: string } | null> {
  const r = await db.one<{ n: number; show_id: string | null }>(
    `select count(*)::int as n, (array_agg(coalesce(em.event_id, em.past_show_id) order by m.created_at desc))[1] as show_id
     from footage_matches m join event_media em on em.id = m.media_id join users u on u.id = m.user_id where m.user_id = $1 and not m.hidden and u.footage_opt_in`, [userId]);
  if (!r?.n || !r.show_id) return null;
  const [s] = await showsById([r.show_id]);
  return s ? { count: r.n, fromLabel: `${s.artist} live at ${s.venue}` } : null;
}

// ---------------------------------------------------------------- management

const adminRow = (r: any): footage.MediaAdminRow => ({
  mediaId: r.id, title: r.title, kind: r.kind, durationS: r.duration_s, scanStatus: r.scan_status, matchedFans: r.matched ?? 0, aiPick: r.ai_pick, readyToPost: r.ready_to_post,
});
const ADMIN = `select em.*, (select count(distinct m.user_id)::int from footage_matches m where m.media_id = em.id and not m.hidden) as matched from event_media em`;

export async function uploadUrl(raw: unknown): Promise<footage.UploadUrl> {
  const b = parse(footage.UploadUrlBody, raw);
  if (!storageReady()) throw new BadRequestException('Media storage is not set up yet');
  const show = await showOr404(b.showId);
  if (b.kind === 'photo' !== b.contentType.startsWith('image/')) throw new BadRequestException('The file type does not match photo or video');
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'video/mp4': 'mp4', 'video/quicktime': 'mov' }[b.contentType]!;
  const id = randomUUID();
  const key = `media/${show.id}/${id}.${ext}`;
  await db.exec(
    `insert into event_media (id, artist_id, event_id, past_show_id, kind, title, storage_key) values ($1, $2, $3, $4, $5, $6, $7)`,
    [id, show.artistId, show.type === 'event' ? show.id : null, show.type === 'past' ? show.id : null, b.kind, b.filename.replace(/\.[a-z0-9]+$/i, '').slice(0, 120), key]);
  return { mediaId: id, ...(await signedPut(key, b.contentType)) };
}

/** Waits for a scan job, then tells the fans it found and gives Management the count. */
async function follow(jobId: string, mediaId: string, artistId: string, showId: string): Promise<void> {
  try {
    for (let i = 0; i < 150; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const j = await face.job(jobId);
      if (j.status === 'failed') throw new Error('failed');
      if (j.status !== 'done') continue;
      await announce();
      const n = await db.one<{ n: number }>(`select count(distinct user_id)::int as n from footage_matches where media_id = $1 and not hidden`, [mediaId]);
      await tx((q) => emit(q, 'footage.scanned', { roles: ['manager'], artistIds: [artistId] }, { mediaId, showId, matchedFans: n?.n ?? 0 }));
      return;
    }
    throw new Error('timeout');
  } catch {
    await db.exec(`update event_media set scan_status = 'failed' where id = $1 and scan_status <> 'done'`, [mediaId]);
    console.error('[footage] scan did not finish');
  }
}

export async function complete(mediaId: string, raw: unknown): Promise<footage.MediaAdminRow> {
  const b = parse(footage.CompleteBody, raw);
  const m = await db.one(`select id, artist_id, storage_key, uploaded_at, coalesce(event_id, past_show_id) as show_id from event_media where id = $1`, [mediaId]);
  if (!m || !m.storage_key) throw new NotFoundException('Media not found');
  if (!(await objectExists(m.storage_key))) throw new BadRequestException('The file has not arrived yet. Upload it, then try again.');
  // Only scan when someone may be searched: an opted-in fan with a face on file and a ticket or attendance for this show.
  const eligible = await db.one<{ n: number }>(
    `select count(*)::int as n from users u where u.footage_opt_in and u.deleted_at is null and exists (select 1 from face_references r where r.user_id = u.id)
       and (exists (select 1 from tickets t where t.user_id = u.id and t.event_id = $1 and t.status <> 'cancelled') or exists (select 1 from past_attendance pa where pa.user_id = u.id and pa.show_id = $1))`, [m.show_id]);
  const scan = Boolean(eligible?.n && faceReady());
  // The row is marked uploaded before the scan is asked for: the face service only picks up uploaded media.
  await tx(async (q) => {
    await q.exec(`update event_media set uploaded_at = coalesce(uploaded_at, now()), title = coalesce($2::text, title), scan_status = $3 where id = $1`, [mediaId, b.title || null, scan ? 'queued' : 'none']);
    if (!m.uploaded_at) await emit(q, 'footage.uploaded', { roles: ['manager'], artistIds: [m.artist_id] }, { mediaId, showId: m.show_id });
  });
  if (scan) {
    const jobId = await face.scan({ media_ids: [mediaId] }).then((r) => r.job_id).catch(() => null);
    if (jobId) void follow(jobId, mediaId, m.artist_id, m.show_id);
    else await db.exec(`update event_media set scan_status = 'failed' where id = $1 and scan_status = 'queued'`, [mediaId]);
  }
  return adminRow(await db.one(`${ADMIN} where em.id = $1`, [mediaId]));
}

/** Removes an uploaded file: the row, its matches, and every object cut from it. Seeded poster tiles cannot be removed. */
export async function removeMedia(mediaId: string): Promise<{ ok: true }> {
  const m = await db.one(`select storage_key, thumb_key, is_seed, artist_id, coalesce(event_id, past_show_id) as show_id from event_media where id = $1`, [mediaId]);
  if (!m || m.is_seed) throw new NotFoundException('Media not found');
  const cut = await db.query<{ clip_key: string | null; thumb_key: string | null }>(`select clip_key, thumb_key from footage_matches where media_id = $1`, [mediaId]);
  await tx(async (q) => {
    await q.exec(`delete from fan_notifications where media_id = $1`, [mediaId]);
    await q.exec(`delete from event_media where id = $1`, [mediaId]);
    await emit(q, 'footage.uploaded', { roles: ['manager'], artistIds: [m.artist_id] }, { mediaId, showId: m.show_id, removed: true });
  });
  await deleteObjects([m.storage_key, m.thumb_key, ...cut.flatMap((c) => [c.clip_key, c.thumb_key])]);
  return { ok: true };
}

/** Shows that can take media: upcoming events and past shows of the last 60 days. For the Footage tab's picker. */
export async function shows(): Promise<{ showId: string; label: string; date: string; media: number }[]> {
  const today = demoNow().toISOString().slice(0, 10);
  const rows = await db.query<{ id: string; media: number }>(
    `select s.id, (select count(*)::int from event_media em where coalesce(em.event_id, em.past_show_id) = s.id and (em.uploaded_at is not null or em.is_seed)) as media
     from (select id, (starts_at at time zone 'Europe/Bucharest')::date as d from events where deleted_at is null
           union all select id, show_date from past_shows) s
     where s.d between $1::date - 60 and $1::date + 120`, [today]);
  const list = await showsById(rows.map((r) => r.id));
  return list.sort((a, b) => b.date.localeCompare(a.date)).map((s) => ({ showId: s.id, label: s.label, date: s.date, media: rows.find((r) => r.id === s.id)?.media ?? 0 }));
}

export async function showMedia(showId: string): Promise<footage.MediaAdminRow[]> {
  await showOr404(showId);
  return (await db.query(`${ADMIN} where coalesce(em.event_id, em.past_show_id) = $1 and (em.uploaded_at is not null or em.is_seed) order by em.ai_rank nulls last, em.created_at`, [showId])).map(adminRow);
}

// ---------------------------------------------------------------- artist

const VISIBLE = `(em.uploaded_at is not null or em.is_seed)`;

export async function artistShows(user: AuthUser): Promise<footage.ArtistFootage> {
  const artistId = requireArtistId(user);
  const rows = await db.query<{ show_id: string; clips: number; newest: Date }>(
    `select coalesce(em.event_id, em.past_show_id) as show_id, count(*)::int as clips, max(coalesce(em.uploaded_at, em.created_at)) as newest
     from event_media em where em.artist_id = $1 and ${VISIBLE} group by 1`, [artistId]);
  const shows = await showsById(rows.map((r) => r.show_id));
  const weekAgo = demoNow().getTime() - 7 * 86_400_000;
  return {
    shows: shows.sort((a, b) => b.date.localeCompare(a.date)).map((s) => {
      const r = rows.find((x) => x.show_id === s.id)!;
      return { showId: s.id, label: s.label, date: s.date, clips: r.clips, isNew: r.newest.getTime() > weekAgo };
    }),
  };
}

async function clips(artistId: string, showId: string, limit: number | null): Promise<footage.Clip[]> {
  const rows = await db.query(
    `select em.* from event_media em where em.artist_id = $1 and coalesce(em.event_id, em.past_show_id) = $2 and ${VISIBLE}
     order by em.ai_pick desc, em.ai_rank nulls last, em.created_at limit $3`, [artistId, showId, limit ?? 500]);
  return Promise.all(rows.map(async (r): Promise<footage.Clip> => ({
    mediaId: r.id, kind: r.kind, title: r.title ?? (r.kind === 'photo' ? 'Photo' : 'Clip'), durationLabel: duration(r.duration_s), aspect: r.aspect, resolution: r.resolution, camera: r.camera,
    aiPick: r.ai_pick, readyToPost: r.ready_to_post, posterUrl: await signedGet(r.thumb_key ?? (r.kind === 'photo' ? r.storage_key : null)), url: await signedGet(r.storage_key),
  })));
}

export async function artistShow(user: AuthUser, showId: string): Promise<footage.ArtistFootageShow> {
  const artistId = requireArtistId(user);
  const show = await showOr404(showId);
  // Another artist's show is "not found".
  if (show.artistId !== artistId) throw new NotFoundException('Show not found');
  const list = await clips(artistId, showId, null);
  return { showId, label: show.label, aiPicked: list.filter((c) => c.aiPick).length, clips: list, privacyNote: PRIVACY };
}

/** For Artist home: the newest show with footage and two of its clips. */
export async function artistHome(artistId: string): Promise<artist.ArtistHome['footage']> {
  const r = await db.one<{ show_id: string; n: number }>(
    `select coalesce(em.event_id, em.past_show_id) as show_id, count(*)::int as n from event_media em where em.artist_id = $1 and ${VISIBLE}
     group by 1 order by max(coalesce(em.uploaded_at, em.created_at)) desc limit 1`, [artistId]);
  if (!r) return null;
  const [s] = await showsById([r.show_id]);
  if (!s) return null;
  const two = await clips(artistId, r.show_id, 2);
  return { showLabel: `${s.venue} · ${s.city}`, count: r.n, clips: two.map((c) => ({ id: c.mediaId, title: c.title, thumbUrl: c.posterUrl, durationS: null })) };
}

// ---------------------------------------------------------------- artist photo (object storage lives here)
export const photoStore = {
  url: (key: string) => signedGet(key),
  async put(artistId: string, imageBase64: string): Promise<string> {
    if (!storageReady()) throw new BadRequestException('Photo upload is not available yet');
    const img = decodeImage(imageBase64, 6 * 1024 * 1024);
    if (!img) throw new BadRequestException('Use a JPEG or PNG photo under 6 MB');
    const key = `artists/${artistId}/photo-${randomUUID()}.${img.ext}`;
    await putObject(key, img.bytes, img.contentType);
    return key;
  },
};
