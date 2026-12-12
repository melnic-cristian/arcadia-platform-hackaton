import { Pool, PoolClient, types } from 'pg';
import { config } from './config';

// bigint and numeric come back as numbers (all our values are far below 2^53); dates stay 'YYYY-MM-DD'.
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1700, (v) => Number(v));
types.setTypeParser(1082, (v) => v);

/** Anything that can run SQL: the pool or an open transaction. */
export interface Q {
  query<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = any>(sql: string, params?: unknown[]): Promise<T | null>;
  exec(sql: string, params?: unknown[]): Promise<number>;
}

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    const url = config().DATABASE_URL;
    const ssl = /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined;
    pool = new Pool({ connectionString: url, max: 12, ssl });
    pool.on('error', (e) => console.error('[db] idle client error:', e.message));
  }
  return pool;
}

function wrap(runner: { query: (sql: string, params?: any[]) => Promise<{ rows: any[]; rowCount: number | null }> }): Q {
  return {
    async query(sql, params) {
      return (await runner.query(sql, params as any[])).rows;
    },
    async one(sql, params) {
      return (await runner.query(sql, params as any[])).rows[0] ?? null;
    },
    async exec(sql, params) {
      return (await runner.query(sql, params as any[])).rowCount ?? 0;
    },
  };
}

export const db: Q = {
  query: (sql, params) => wrap(getPool()).query(sql, params),
  one: (sql, params) => wrap(getPool()).one(sql, params),
  exec: (sql, params) => wrap(getPool()).exec(sql, params),
};

/** Runs fn inside one transaction; rolls back on any throw. */
export async function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  const client: PoolClient = await getPool().connect();
  try {
    await client.query('BEGIN');
    const out = await fn(wrap(client));
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) await pool.end();
  pool = null;
}
