import { BadRequestException, NotFoundException } from '@nestjs/common';
import { hash } from 'bcryptjs';
import type { AuthUser } from '../core/auth';
import { requireArtistId } from '../core/auth';
import { db, Q, tx } from '../core/db';
import { parse } from '../core/validate';
import { artist, auth } from '../contracts';
import { completeStep } from '../management/roster';
import { emit, STAFF } from '../platform/events.service';
import { createSession } from '../platform/session';

const PLATFORMS: { platform: artist.Platform; label: string; connected: string; open: string }[] = [
  { platform: 'spotify_for_artists', label: 'Spotify for Artists', connected: 'Streams, listeners and playlists, synced daily', open: 'Streams, listeners and playlists for your songs' },
  { platform: 'youtube', label: 'YouTube', connected: 'Views and subscribers for your channel, synced daily', open: 'Views and subscribers for your channel' },
  { platform: 'apple_music_for_artists', label: 'Apple Music for Artists', connected: 'Plays and Shazams, synced daily', open: 'Plays and Shazams for your songs' },
  { platform: 'tiktok', label: 'TikTok', connected: 'No login needed: the label tracks your public sound pages', open: 'No login needed: the label tracks your public sound pages' },
];

export const initials = (name: string): string => {
  const w = name.replace(/^The\s+/i, '').split(/\s+/).filter(Boolean);
  return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? '?').slice(0, 2)).toUpperCase();
};
const mask = (email: string): string => {
  const [name, domain] = email.split('@');
  return domain ? `${name[0]}•••••${name.length > 1 ? name[name.length - 1] : ''}@${domain}` : '•••';
};

// The photo store belongs to the footage module (object storage). It plugs in here.
type PhotoStore = { url(key: string): Promise<string | null>; put(artistId: string, imageBase64: string): Promise<string> };
let photos: PhotoStore | null = null;
export function setPhotoStore(s: PhotoStore): void {
  photos = s;
}

export async function me(artistId: string, q: Q = db): Promise<artist.ArtistMe> {
  const a = await q.one(`select id, name, genre, home_city, manager_name, bio, photo_key, status, app_step from artists where id = $1`, [artistId]);
  if (!a) throw new NotFoundException('Artist not found');
  const rows = await q.query<{ platform: string; status: 'connected' | 'not_connected' | 'automatic'; handle: string | null }>(
    `select platform, status, handle from artist_platform_connections where artist_id = $1`, [artistId]);
  // Artists who were on the roster before the app existed never went through the invite steps.
  const step = (a.app_step ?? (a.status === 'roster' ? 'done' : 'profile')) as artist.ArtistMe['onboarding']['step'];
  let photoUrl: string | null = null;
  if (a.photo_key && photos) photoUrl = await photos.url(a.photo_key).catch(() => null);
  return {
    artistId: a.id, name: a.name, initials: initials(a.name), genre: a.genre, basedIn: a.home_city, manager: a.manager_name, bio: a.bio, photoUrl,
    status: a.status === 'onboarding' ? 'onboarding' : 'roster', onboarding: { step, completed: step === 'done' },
    platforms: PLATFORMS.map((p) => {
      const r = rows.find((x) => x.platform === p.platform);
      const status = r?.status ?? (p.platform === 'tiktok' ? 'automatic' : 'not_connected');
      return { platform: p.platform, label: p.label, status, handle: r?.handle ?? null, description: status === 'not_connected' ? p.open : p.connected };
    }),
  };
}

// ---- invites (public)
async function invite(code: string, q: Q = db) {
  const i = await q.one(
    `select i.id, i.artist_id, i.email, i.code, i.opened_at, i.accepted_at, i.expires_at, a.name,
            coalesce(nullif(u.display_name, ''), u.first_name, 'Arcadia Sound') as invited_by
     from artist_invites i join artists a on a.id = i.artist_id left join users u on u.id = i.invited_by where i.code = $1`, [code]);
  if (!i) throw new NotFoundException('This invite link is not valid');
  return i;
}

export async function invitePreview(code: string): Promise<artist.InvitePreview> {
  const i = await invite(code);
  const status = i.accepted_at ? 'accepted' : i.expires_at < new Date() ? 'expired' : 'valid';
  if (status === 'valid' && !i.opened_at) {
    await tx(async (q) => {
      // Set once: a second open is not news for the label.
      if (await q.exec(`update artist_invites set opened_at = now() where id = $1 and opened_at is null`, [i.id])) {
        await emit(q, 'artist.invite_opened', { roles: STAFF }, { artistId: i.artist_id, inviteId: i.id });
      }
    });
  }
  return { code: i.code, artistName: i.name, initials: initials(i.name), invitedBy: i.invited_by, emailMasked: mask(i.email), status };
}

export async function acceptInvite(code: string, raw: unknown): Promise<auth.Session> {
  const b = parse(artist.AcceptBody, raw);
  const password = await hash(b.password, 10);
  return tx(async (q) => {
    const i = await q.one(`select i.id, i.artist_id, i.email, i.accepted_at, i.expires_at, a.name from artist_invites i join artists a on a.id = i.artist_id where i.code = $1 for update of i`, [code]);
    if (!i) throw new NotFoundException('This invite link is not valid');
    if (i.accepted_at) throw new BadRequestException('This invite was already used. Sign in instead.');
    if (i.expires_at < new Date()) throw new BadRequestException('This invite has expired. Ask your manager for a new one.');
    if (await q.one(`select 1 from users where lower(email) = lower($1) and deleted_at is null`, [i.email])) throw new BadRequestException('An account with this e-mail already exists. Sign in instead.');
    const u = await q.one<{ id: string }>(
      `insert into users (email, password, first_name, display_name, role, artist_id) values (lower($1), $2, $3, $3, 'artist', $4) returning id`,
      [i.email, password, i.name, i.artist_id]);
    await q.exec(`update artist_invites set accepted_at = now(), accepted_user_id = $2, opened_at = coalesce(opened_at, now()) where id = $1`, [i.id, u!.id]);
    await q.exec(`update artists set app_step = 'profile' where id = $1`, [i.artist_id]);
    await completeStep(q, i.artist_id, 'artist_app_invite', { acceptedAt: new Date().toISOString() });
    await emit(q, 'artist.joined', { roles: STAFF }, { artistId: i.artist_id });
    return createSession(u!.id, q);
  });
}

// ---- profile and platforms
export async function patchMe(user: AuthUser, raw: unknown): Promise<artist.ArtistMe> {
  const id = requireArtistId(user);
  const b = parse(artist.MePatch, raw);
  return tx(async (q) => {
    await q.exec(
      `update artists set genre = coalesce($2::text, genre), home_city = coalesce($3::text, home_city), bio = coalesce($4::text, bio),
              app_step = case when app_step = 'profile' then 'connect' else app_step end where id = $1`,
      [id, b.genre ?? null, b.basedIn ?? null, b.bio ?? null]);
    await emit(q, 'artist.profile_updated', { roles: ['manager'] }, { artistId: id });
    return me(id, q);
  });
}

export async function setPhoto(user: AuthUser, raw: unknown): Promise<artist.ArtistMe> {
  const id = requireArtistId(user);
  const b = parse(artist.PhotoBody, raw);
  if (!photos) throw new BadRequestException('Photo upload is not available yet');
  const key = await photos.put(id, b.imageBase64);
  return tx(async (q) => {
    await q.exec(`update artists set photo_key = $2 where id = $1`, [id, key]);
    await emit(q, 'artist.profile_updated', { roles: ['manager'] }, { artistId: id });
    return me(id, q);
  });
}

/** Simulated: no login with the platform happens. Spotify for Artists completes the "streaming data" step. */
export async function connect(user: AuthUser, rawPlatform: string): Promise<artist.ArtistMe> {
  const id = requireArtistId(user);
  const platform = parse(artist.Platform, rawPlatform);
  return tx(async (q) => {
    const a = await q.one<{ slug: string }>(`select slug from artists where id = $1`, [id]);
    const status = platform === 'tiktok' ? 'automatic' : 'connected';
    await q.exec(
      `insert into artist_platform_connections (artist_id, platform, status, handle, connected_at) values ($1, $2, $3, $4, now())
       on conflict (artist_id, platform) do update set status = excluded.status, handle = excluded.handle, connected_at = coalesce(artist_platform_connections.connected_at, now())`,
      [id, platform, status, platform === 'youtube' ? `@${a!.slug.replace(/-/g, '')}` : null]);
    await emit(q, 'artist.platform_connected', { roles: ['manager'], artistIds: [id] }, { artistId: id, platform });
    if (platform === 'spotify_for_artists') await completeStep(q, id, 'streaming_data', { platform });
    return me(id, q);
  });
}

export async function completeOnboarding(user: AuthUser): Promise<artist.ArtistMe> {
  const id = requireArtistId(user);
  await db.exec(`update artists set app_step = 'done' where id = $1`, [id]);
  return me(id);
}
