import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from './config';

// HS256 JWT with node:crypto (jose is ESM-only and this API compiles to CommonJS).
export interface Claims {
  sub: string;
  role: string;
  artistId?: string | null;
  exp: number;
  iat: number;
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const HEADER = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));

function sign(data: string): Buffer {
  return createHmac('sha256', config().JWT_SECRET).update(data).digest();
}

export function signToken(claims: { sub: string; role: string; artistId?: string | null }, ttlSeconds: number): string {
  const iat = Math.floor(Date.now() / 1000);
  const body = b64(JSON.stringify({ ...claims, iat, exp: iat + ttlSeconds }));
  return `${HEADER}.${body}.${b64(sign(`${HEADER}.${body}`))}`;
}

export function verifyToken(token: string): Claims | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== HEADER) return null;
  const expected = sign(`${parts[0]}.${parts[1]}`);
  let given: Buffer;
  try {
    given = Buffer.from(parts[2], 'base64url');
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as Claims;
    if (typeof claims.sub !== 'string' || typeof claims.exp !== 'number') return null;
    if (claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}
