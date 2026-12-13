import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { config } from '../core/config';
import { seedId } from '../core/ids';
import { AuthUser, CurrentUser, Public, Roles } from '../core/auth';
import { db, tx } from '../core/db';
import { llmStatus } from '../core/llm';
import { parse } from '../core/validate';
import { auth, common, sync } from '../contracts';
import { emit, STAFF } from './events.service';
import { badgesFor, getResetHooks } from './registries';
import { createSession, sessionUser } from './session';

@Controller()
export class PlatformController {
  @Public()
  @Get('health')
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }

  @Public()
  @Post('auth/login')
  @HttpCode(200)
  async login(@Body() raw: unknown) {
    const body = parse(auth.LoginBody, raw);
    const user = await db.one<{ id: string; password: string; role: common.Role }>(
      'select id, password, role from users where lower(email) = lower($1) and deleted_at is null',
      [body.email],
    );
    // Same message for an unknown e-mail and a wrong password.
    const ok = user ? await compare(body.password, user.password).catch(() => false) : false;
    if (!user || !ok) throw new UnauthorizedException('Wrong e-mail or password');
    if (!common.APP_ROLES[body.app].includes(user.role)) throw new ForbiddenException('This account cannot sign in to this app');
    return createSession(user.id);
  }

  /** Demo: "Continue with Google / Apple" in the Fan app signs into the seeded demo fan. No provider flow, no password in the app. */
  @Public()
  @Post('auth/demo-social')
  @HttpCode(200)
  async demoSocial(@Body() raw: unknown) {
    parse(auth.DemoSocialBody, raw);
    if (config().DEMO_SOCIAL_LOGIN === 'off') throw new ForbiddenException('Sign in with Google or Apple is not available yet');
    const user = await db.one<{ id: string }>('select id from users where id = $1 and role = $2 and deleted_at is null', [seedId('user-fan-demo'), 'fan']);
    if (!user) throw new UnauthorizedException('The demo account is not set up');
    return createSession(user.id);
  }

  /** For the jury: the test account of an internal app, shown under its sign-in form. Only while DEMO_CREDENTIALS=on. */
  @Public()
  @Get('auth/demo-credentials/:app')
  demoCredentials(@Param('app') app: string): auth.DemoCredentials {
    const c = config();
    const pairs: Record<string, [string | undefined, string | undefined]> = {
      management: [c.MANAGER_EMAIL, c.MANAGER_PASSWORD], scout: [c.SCOUT_EMAIL, c.SCOUT_PASSWORD], artist: [c.ARTIST_DEMO_EMAIL, c.ARTIST_DEMO_PASSWORD],
    };
    const [email, password] = pairs[app] ?? [];
    if (c.DEMO_CREDENTIALS !== 'on' || !email || !password) throw new NotFoundException('No test account');
    return { email, password };
  }

  @Public()
  @Post('auth/register')
  async register(@Body() raw: unknown) {
    const body = parse(auth.RegisterBody, raw);
    const exists = await db.one('select 1 from users where lower(email) = lower($1)', [body.email]);
    if (exists) throw new ConflictException('An account with this e-mail already exists');
    const password = await hash(body.password, 10);
    const userId = await tx(async (q) => {
      const u = await q.one<{ id: string }>(
        `insert into users (email, password, first_name, last_name, display_name, city, role, loyalty_points, pseudonym)
         values ($1, $2, $3, $4, $5, coalesce($6, 'București'), 'fan', 340, 'FAN-' || upper(substr(md5(random()::text), 1, 4)))
         returning id`,
        [body.email.toLowerCase(), password, body.firstName, body.lastName ?? null, [body.firstName, body.lastName].filter(Boolean).join(' '), body.city ?? null],
      );
      const id = u!.id;
      if (body.followArtistIds?.length) {
        const followed = await q.query<{ artist_id: string }>(
          `insert into follows (user_id, artist_id)
           select $1::uuid, a.id from artists a where a.id = any($2::uuid[]) and a.fan_page_enabled
           on conflict do nothing returning artist_id`,
          [id, body.followArtistIds],
        );
        for (const f of followed) await emit(q, 'follow.changed', { roles: ['manager'] }, { artistId: f.artist_id, following: true });
      }
      // Demo nicety: new accounts get 2 tickets for grant_on_signup events (no order, so sales don't move).
      await q.exec(
        `insert into tickets (user_id, event_id, ticket_type, label, seat_index)
         select $1::uuid, e.id, e.ticket_types->0->>'key', e.ticket_types->0->>'label', g
         from events e cross join generate_series(1, 2) g
         where e.grant_on_signup and e.deleted_at is null and e.sale_status in ('on_sale', 'sold_out')`,
        [id],
      );
      return id;
    });
    return createSession(userId);
  }

  @Get('auth/me')
  async me(@CurrentUser() user: AuthUser) {
    return sessionUser(user.id);
  }

  @Patch('auth/me')
  async updateMe(@CurrentUser() user: AuthUser, @Body() raw: unknown) {
    const body = parse(auth.UpdateMeBody, raw);
    await db.exec(
      `update users set
         first_name = coalesce($2::text, first_name),
         display_name = case when $2::text is null then display_name else trim($2::text || ' ' || coalesce(last_name, '')) end,
         city = coalesce($3::text, city),
         push_opt_in = coalesce($4::boolean, push_opt_in),
         updated_at = now()
       where id = $1`,
      [user.id, body.firstName ?? null, body.city ?? null, body.pushOptIn ?? null],
    );
    return sessionUser(user.id);
  }

  @Get('sync')
  async sync(@CurrentUser() user: AuthUser, @Query() rawQuery: unknown): Promise<sync.Sync> {
    const { since } = parse(sync.SyncQuery, rawQuery);
    const badges = await badgesFor(user);
    if (since === 0) {
      // First call only takes the cursor: nothing before "now" is replayed.
      const row = await db.one<{ cursor: number }>('select coalesce(max(id), 0) as cursor from domain_events');
      return { cursor: row!.cursor, events: [], more: false, badges };
    }
    const rows = await db.query<{ id: number; type: string; payload: Record<string, unknown>; created_at: Date }>(
      `select id, type, payload, created_at from domain_events
       where id > $1
         and (roles @> array[$2::text] or user_ids @> array[$3::uuid]
              or ($4::uuid is not null and artist_ids @> array[$4::uuid]))
       order by id limit 201`,
      [since, user.role, user.id, user.artistId],
    );
    const more = rows.length > 200;
    const events = rows.slice(0, 200).map((r) => ({ id: r.id, type: r.type, payload: r.payload, at: r.created_at.toISOString() }));
    let cursor = events.length ? events[events.length - 1].id : since;
    if (!more) {
      // Skip past events this caller cannot see, so the next poll starts at the head.
      const head = await db.one<{ cursor: number }>('select coalesce(max(id), 0) as cursor from domain_events');
      cursor = Math.max(cursor, head!.cursor);
    }
    return { cursor, events, more, badges };
  }

  @Roles('manager')
  @Post('management/demo/reset')
  @HttpCode(200)
  async reset() {
    const hooks = getResetHooks();
    const started = Date.now();
    await tx(async (q) => {
      // Everyone who was addressed directly since the last reset must refetch too.
      const touched = await q.query<{ id: string }>(
        `select distinct unnest(user_ids) as id from domain_events where created_at > now() - interval '2 days'`,
      );
      for (const h of hooks) await h.run(q);
      await emit(q, 'demo.reset', { roles: [...STAFF, 'artist'], userIds: touched.map((t) => t.id) }, {});
    });
    console.log(`[reset] ${hooks.length} hooks in ${Date.now() - started} ms`);
    return { ok: true as const, hooks: hooks.map((h) => h.name) };
  }

  @Roles('manager')
  @Get('ai/status')
  aiStatus() {
    return llmStatus();
  }
}
