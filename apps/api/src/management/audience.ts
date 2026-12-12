import { db, Q } from '../core/db';
import { management } from '../contracts';

export type AudienceRules = management.AudienceRules;
const TIERS = ['Gold', 'Silver', 'Fan'] as const;

export interface AudienceScope {
  artistId: string | null;
  eventId: string | null;
  /** Skip fans who got an offer in the last N days (guardrail, offers only). */
  offerGuardDays?: number | null;
}

/**
 * The audience as SQL: push-on fans in the chosen tiers who follow the artist and/or bought one
 * of the artist's shows, minus current ticket holders of the event. Never location.
 * Returns a query selecting (id, tier, linked) and its parameters.
 */
export function audienceQuery(rules: AudienceRules, scope: AudienceScope): { sql: string; params: unknown[] } {
  const params: unknown[] = [rules.tiers, scope.artistId, scope.eventId, scope.offerGuardDays ?? null];
  const link = scope.artistId && (rules.follows_artist || rules.bought_before);
  const linkedSql = `(
      ${rules.follows_artist || !rules.bought_before ? `exists (select 1 from follows f where f.user_id = u.id and f.artist_id = $2)` : 'false'}
      or ${rules.bought_before || !rules.follows_artist ? `exists (
           select 1 from sales_orders o join events e on e.id = o.event_id and e.artist_id = $2
           where o.user_id = u.id or (o.user_id is null and lower(o.buyer_email) = lower(u.email)))` : 'false'}
    )`;
  const sql = `
    select u.id, tier_of(u.loyalty_points) as tier, ${scope.artistId ? linkedSql : 'false'} as linked
    from users u
    where u.role = 'fan' and u.push_opt_in and u.deleted_at is null
      and tier_of(u.loyalty_points) = any($1::text[])
      ${link ? `and ${linkedSql}` : 'and ($2::uuid is null or true)'}
      ${rules.exclude_event_ticket_holders && scope.eventId ? `and not exists (
           select 1 from orders o where o.event_id = $3 and (o.user_id = u.id or (o.user_id is null and lower(o.buyer_email) = lower(u.email))))` : 'and ($3::uuid is null or true)'}
      and ($4::int is null or not exists (
           select 1 from offer_recipients r join offers ofr on ofr.id = r.offer_id
           where r.user_id = u.id and ofr.window_start > now() - make_interval(days => $4::int)))`;
  return { sql, params };
}

export async function audienceCount(rules: AudienceRules, scope: AudienceScope, q: Q = db) {
  const a = audienceQuery(rules, scope);
  const rows = await q.query<{ tier: string; n: number; linked: number }>(
    `select tier, count(*)::int as n, count(*) filter (where linked)::int as linked from (${a.sql}) x group by 1`,
    a.params,
  );
  const by = Object.fromEntries(rows.map((r) => [r.tier, r.n]));
  const count = rows.reduce((s, r) => s + r.n, 0);
  const linked = rows.reduce((s, r) => s + r.linked, 0);
  return { count, linked, byTier: TIERS.map((tier) => ({ tier, count: by[tier] ?? 0 })) };
}
