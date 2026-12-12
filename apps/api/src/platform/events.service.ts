import { db, Q } from '../core/db';
import type { RoleName } from '../core/auth';

export interface Audience {
  roles?: RoleName[];
  userIds?: string[];
  artistIds?: string[];
}

export const STAFF: RoleName[] = ['manager', 'scout'];

/**
 * Writes one domain event. Pass the open transaction so the event commits with the change
 * it describes (CLAUDE.md rule 6).
 */
export async function emit(q: Q, type: string, audience: Audience, payload: Record<string, unknown> = {}): Promise<void> {
  await q.exec(
    `insert into domain_events (type, roles, user_ids, artist_ids, payload)
     values ($1, $2::text[], $3::uuid[], $4::uuid[], $5::jsonb)`,
    [type, audience.roles ?? [], audience.userIds ?? [], (audience.artistIds ?? []).filter(Boolean), JSON.stringify(payload)],
  );
}

/** Rows older than 2 days are dropped at boot (DATA-MODEL §2). */
export async function cleanupEvents(): Promise<void> {
  await db.exec(`delete from domain_events where created_at < now() - interval '2 days'`);
}
