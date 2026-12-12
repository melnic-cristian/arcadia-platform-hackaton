import { db, Q } from '../core/db';
import { signToken } from '../core/jwt';
import type { auth } from '../contracts';

const TIER = (p: number) => (p >= 500 ? 'Gold' : p >= 200 ? 'Silver' : 'Fan');

export async function sessionUser(userId: string, q: Q = db): Promise<auth.SessionUser | null> {
  const u = await q.one(
    `select id, email, role, first_name, last_name, display_name, artist_id, loyalty_points, city,
            push_opt_in, footage_opt_in, face_photo_key
     from users where id = $1 and deleted_at is null`,
    [userId],
  );
  if (!u) return null;
  const fan = u.role === 'fan';
  const name = u.display_name || [u.first_name, u.last_name].filter(Boolean).join(' ') || String(u.email).split('@')[0];
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    displayName: name,
    artistId: u.artist_id,
    tier: fan ? TIER(u.loyalty_points) : null,
    points: fan ? u.loyalty_points : null,
    city: fan ? u.city : null,
    pushOptIn: fan ? u.push_opt_in : null,
    footageOptIn: fan ? u.footage_opt_in : null,
    hasFacePhoto: fan ? Boolean(u.face_photo_key) : null,
  };
}

/** 12 h for staff, 7 days for fans (ARCHITECTURE §5). */
export async function createSession(userId: string, q: Q = db): Promise<auth.Session> {
  const user = await sessionUser(userId, q);
  if (!user) throw new Error('user not found');
  const ttl = user.role === 'fan' ? 7 * 86400 : 12 * 3600;
  return { token: signToken({ sub: user.id, role: user.role, artistId: user.artistId }, ttl), user };
}
