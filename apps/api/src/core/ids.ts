import { createHash, randomBytes } from 'node:crypto';

/** Same value as Postgres `md5(key)::uuid`, so seed ids match on every database. */
export function seedId(key: string): string {
  const h = createHash('md5').update(key).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Deterministic 0..1 number from a string. */
export function hash01(key: string): number {
  return parseInt(createHash('md5').update(key).digest('hex').slice(0, 8), 16) / 0xffffffff;
}

const B32 = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export function randomCode(len = 10): string {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += B32[bytes[i] % B32.length];
  return out;
}
