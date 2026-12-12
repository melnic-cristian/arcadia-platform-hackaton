import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { db, getPool, tx, Q } from './db';

export interface SeedModule {
  /** Unique name, e.g. "core". */
  name: string;
  /** Bump to re-run; run() must then replace its own rows. */
  version: string;
  run(q: Q): Promise<void>;
}

/** apps/api, found by walking up from the compiled file to the folder that holds migrations/. */
export function apiRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(dir, 'migrations')) && existsSync(join(dir, 'package.json'))) return dir;
    dir = dirname(dir);
  }
  throw new Error('Could not find apps/api/migrations');
}

/** Applies every migrations/NNN_name.sql in file-name order. Each file is idempotent. */
export async function runMigrations(): Promise<void> {
  const dir = join(apiRoot(), 'migrations');
  const files = readdirSync(dir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const started = Date.now();
  const client = await getPool().connect();
  try {
    // One API replica runs migrations; the lock makes a second boot wait instead of racing.
    await client.query('select pg_advisory_lock(726001)');
    for (const f of files) {
      try {
        await client.query(readFileSync(join(dir, f), 'utf8'));
      } catch (e) {
        throw new Error(`Migration ${f} failed: ${(e as Error).message}`);
      }
    }
    await client.query('select pg_advisory_unlock(726001)');
  } finally {
    client.release();
  }
  console.log(`[boot] migrations applied: ${files.length} files in ${Date.now() - started} ms`);
}

/** Runs each seed module once per version, in the given order, each in its own transaction. */
export async function runSeeds(seeds: SeedModule[]): Promise<void> {
  const done = new Map((await db.query<{ name: string; version: string }>('select name, version from seed_meta')).map((r) => [r.name, r.version]));
  for (const s of seeds) {
    if (done.get(s.name) === s.version) continue;
    const started = Date.now();
    await tx(async (q) => {
      await s.run(q);
      await q.exec(
        `insert into seed_meta (name, version) values ($1, $2)
         on conflict (name) do update set version = excluded.version, applied_at = now()`,
        [s.name, s.version],
      );
    });
    console.log(`[boot] seed ${s.name}@${s.version} applied in ${Date.now() - started} ms`);
  }
}
