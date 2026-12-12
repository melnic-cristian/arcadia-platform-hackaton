import { hash } from 'bcryptjs';
import { config } from '../core/config';
import { db } from '../core/db';
import { seedId } from '../core/ids';

// The four demo accounts exist as seed rows with fixed ids (SEED §1). At boot their e-mail and
// password are set from the environment. Nothing here is ever logged except variable names.
const FIXED = [
  { key: 'user-manager', email: 'MANAGER_EMAIL', password: 'MANAGER_PASSWORD' },
  { key: 'user-scout', email: 'SCOUT_EMAIL', password: 'SCOUT_PASSWORD' },
  { key: 'user-artist-mira-vale', email: 'ARTIST_DEMO_EMAIL', password: 'ARTIST_DEMO_PASSWORD' },
  { key: 'user-fan-demo', email: 'FAN_DEMO_EMAIL', password: 'FAN_DEMO_PASSWORD' },
] as const;

export async function bootstrapAccounts(): Promise<void> {
  const env = config();
  for (const a of FIXED) {
    const email = env[a.email];
    const password = env[a.password];
    if (!email || !password) {
      console.warn(`[accounts] ${a.email} / ${a.password} not set: that demo account cannot sign in`);
      continue;
    }
    await db.exec('update users set email = $2, password = $3, updated_at = now() where id = $1', [
      seedId(a.key),
      email.toLowerCase(),
      await hash(password, 10),
    ]);
  }

  // Teammates for the live footage demo: fan accounts that share the demo fan password.
  const team = (env.TEAM_FAN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (team.length && env.FAN_DEMO_PASSWORD) {
    const pw = await hash(env.FAN_DEMO_PASSWORD, 10);
    for (const email of team) {
      await db.exec(
        `insert into users (id, email, password, first_name, display_name, role, loyalty_points, pseudonym, is_seed)
         values ($1, $2::text, $3, $4::text, $4::text, 'fan', 340, 'FAN-' || upper(substr(md5($2::text), 1, 4)), true)
         on conflict (id) do update set email = excluded.email, password = excluded.password`,
        [seedId('user-team-' + email), email, pw, email.split('@')[0]],
      );
    }
  }
}

/** Ids of the team fans, for the footage seed and reset. */
export function teamFanIds(): string[] {
  return (config().TEAM_FAN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean).map((e) => seedId('user-team-' + e));
}
