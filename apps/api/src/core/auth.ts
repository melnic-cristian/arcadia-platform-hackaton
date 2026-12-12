import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { db } from './db';
import { verifyToken } from './jwt';

export type RoleName = 'fan' | 'manager' | 'scout' | 'artist';

export interface AuthUser {
  id: string;
  email: string;
  role: RoleName;
  /** Always read from the DB row, never from the request (ARCHITECTURE §5). */
  artistId: string | null;
}

const PUBLIC = 'arcadia:public';
const ROLES = 'arcadia:roles';

/** Opts a route out of the global JWT guard. */
export const Public = () => SetMetadata(PUBLIC, true);
/** Restricts a controller or route to these roles. */
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES, roles);
/** The authenticated caller. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers?.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    const claims = token ? verifyToken(token) : null;
    if (!claims) throw new UnauthorizedException('Please sign in again');

    // Role and artist come from the DB on every request: roles can change.
    const row = await db.one<{ id: string; email: string; role: RoleName; artist_id: string | null }>(
      'select id, email, role, artist_id from users where id = $1 and deleted_at is null',
      [claims.sub],
    );
    if (!row) throw new UnauthorizedException('Please sign in again');
    const user: AuthUser = { id: row.id, email: row.email, role: row.role, artistId: row.artist_id };
    req.user = user;

    const roles = this.reflector.getAllAndOverride<RoleName[]>(ROLES, targets);
    if (roles?.length && !roles.includes(user.role)) throw new ForbiddenException('Your account cannot use this');
    return true;
  }
}

/** The caller's artist id, or 403 for an artist account that is not linked to one. */
export function requireArtistId(user: AuthUser): string {
  if (!user.artistId) throw new ForbiddenException('This account is not linked to an artist');
  return user.artistId;
}
