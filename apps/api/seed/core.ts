import type { SeedModule } from '../src/core/boot';
import { addDays } from '../src/core/clock';
import type { Q } from '../src/core/db';
import { hash01 } from '../src/core/ids';
import { ADDONS, ARTISTS, EVENTS, EventSeed, FAN_COUNT, FOLLOWS, IASI_AUDIENCE, ONBOARDING_STEPS, TIERS, USER, artistId, eventByKey } from './core-data';

const LAST_DAY = '2026-12-11';

/** Splits n into parts proportional to weights, exactly (largest remainder). */
export function allocate(n: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (n * w) / total);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0; left > 0; i++, left--) out[order[i % order.length][1]]++;
  return out;
}

/**
 * Tickets sold per day and ticket type, following the event's actual curve exactly at every
 * anchor, with exact per-type totals (SEED §4).
 */
export function dailyPlan(ev: EventSeed): { day: string; type: string; tickets: number }[] {
  const totalSold = ev.types.reduce((a, t) => a + t.sold, 0);
  const anchors = ev.actual.map(([daysOut, v, unit]) => ({ daysOut, cum: unit === 'tickets' ? v : Math.round((v / 100) * ev.capacity) }));
  if (anchors[anchors.length - 1].cum !== totalSold) {
    throw new Error(`${ev.key}: curve ends at ${anchors[anchors.length - 1].cum}, ticket types say ${totalSold}`);
  }

  // Tickets per day.
  const perDay: { day: string; n: number }[] = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    const days: number[] = [];
    for (let d = i === 0 ? a.daysOut : a.daysOut - 1; d >= b.daysOut; d--) days.push(d);
    const weights = days.map((d) => {
      const date = addDays(ev.date, -d);
      const dow = new Date(date + 'T00:00:00Z').getUTCDay();
      return 1 + 0.5 * (hash01(`${ev.key}-day-${d}`) - 0.5) + (dow === 5 || dow === 6 ? 0.25 : 0);
    });
    const parts = allocate(b.cum - a.cum, weights);
    days.forEach((d, j) => perDay.push({ day: addDays(ev.date, -d), n: parts[j] }));
  }

  // An evenly mixed sequence of ticket types with the exact totals.
  const seq = ev.types
    .flatMap((t, ti) => Array.from({ length: t.sold }, (_, j) => ({ pos: (j + 0.5) / t.sold, ti, key: t.key })))
    .sort((x, y) => x.pos - y.pos || x.ti - y.ti);

  const out: { day: string; type: string; tickets: number }[] = [];
  let cursor = 0;
  for (const d of perDay) {
    const counts = new Map<string, number>();
    for (let k = 0; k < d.n; k++) counts.set(seq[cursor + k].key, (counts.get(seq[cursor + k].key) ?? 0) + 1);
    cursor += d.n;
    for (const [type, tickets] of counts) out.push({ day: d.day, type, tickets });
  }
  if (out.some((r) => r.day > LAST_DAY)) throw new Error(`${ev.key}: curve runs past ${LAST_DAY}`);
  return out;
}

const AUDIENCE_SQL = `
  with linked as (
    select f.user_id as id from follows f where f.artist_id = $1
    union
    select u.id from orders o
      join events e on e.id = o.event_id and e.artist_id = $1
      join users u on u.id = o.user_id or (o.user_id is null and lower(u.email) = lower(o.buyer_email))
  ), holders as (
    select u.id from orders o
      join users u on u.id = o.user_id or (o.user_id is null and lower(u.email) = lower(o.buyer_email))
    where o.event_id = $2
  )
  select u.id from users u
  where u.role = 'fan' and u.push_opt_in and u.deleted_at is null
    and u.id in (select id from linked) and u.id not in (select id from holders)`;

async function run(q: Q): Promise<void> {
  // Own rows only: a version bump replaces what this seed wrote.
  await q.exec(`delete from tickets where is_seed`);
  await q.exec(`delete from orders where is_seed`);
  await q.exec(`delete from follows where is_seed`);

  // ---- artists, add-ons, onboarding steps
  for (const a of ARTISTS) {
    await q.exec(
      `insert into artists (id, name, slug, genre, monthly_listeners, status, signed_at, deal, manager_name, home_city, fan_page_enabled, is_seed, created_at)
       values ($1, $2, $3, $4, $5, 'roster', '2026-03-01T10:00:00Z', 'Album deal · 3 years', 'Andrei P.', $6, true, true, '2026-03-01T10:00:00Z')
       on conflict (id) do update set name = excluded.name, genre = excluded.genre, monthly_listeners = excluded.monthly_listeners, home_city = excluded.home_city`,
      [artistId(a.key), a.name, a.key, a.genre, a.monthlyListeners, a.homeCity],
    );
    for (const step of ONBOARDING_STEPS) {
      await q.exec(
        `insert into artist_onboarding_steps (artist_id, step, status, done_at) values ($1, $2, 'done', '2026-03-01T10:00:00Z')
         on conflict do nothing`,
        [artistId(a.key), step],
      );
    }
  }
  for (const a of ADDONS) {
    await q.exec(
      `insert into addons (id, title, detail, price_lei, featured, sort_order) values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do update set title = excluded.title, detail = excluded.detail, price_lei = excluded.price_lei, featured = excluded.featured, sort_order = excluded.sort_order`,
      [a.id, a.title, a.detail, a.price, a.featured, a.sort],
    );
  }

  // ---- events
  for (const e of EVENTS) {
    await q.exec(
      `insert into events (id, artist_id, title, venue, city, starts_at, doors, about, price_lei, fee_lei, capacity, ticket_types, usual_pace_curve,
                           sales_open_at, sale_status, presale, grant_on_signup, is_seed, created_at)
       values ($1, $2, $3, $4, $5, ($6 || ' ' || $7)::timestamp at time zone 'Europe/Bucharest', $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb,
               ($14 || ' 10:00')::timestamp at time zone 'Europe/Bucharest', 'on_sale', $15, $16, true,
               ($14 || ' 09:00')::timestamp at time zone 'Europe/Bucharest')
       on conflict (id) do update set title = excluded.title, venue = excluded.venue, city = excluded.city, starts_at = excluded.starts_at,
         doors = excluded.doors, about = excluded.about, price_lei = excluded.price_lei, fee_lei = excluded.fee_lei, capacity = excluded.capacity,
         ticket_types = excluded.ticket_types, usual_pace_curve = excluded.usual_pace_curve, sales_open_at = excluded.sales_open_at,
         presale = excluded.presale, grant_on_signup = excluded.grant_on_signup`,
      [
        e.id, artistId(e.artist), e.title, e.venue, e.city, e.date, e.doors, e.about,
        Math.min(...e.types.map((t) => t.price)), e.fee, e.capacity,
        JSON.stringify(e.types.map((t) => ({ key: t.key, label: t.label, capacity: t.capacity, price_lei: t.price, description: t.description }))),
        JSON.stringify(e.usual), e.salesOpen, Boolean(e.presale), Boolean(e.grantOnSignup),
      ],
    );
  }

  // ---- staff and demo accounts (placeholders; e-mail and password come from env at boot)
  const accounts: [string, string, string, string, string | null][] = [
    [USER.manager, 'manager', 'Andrei', 'Andrei P.', null],
    [USER.scout, 'scout', 'Radu', 'Radu T.', null],
    [USER.artistMira, 'artist', 'Mira', 'Mira Vale', artistId('mira-vale')],
    [USER.fanDemo, 'fan', 'Andrei', 'Andrei Popescu', null],
  ];
  for (const [id, role, first, display, artist] of accounts) {
    await q.exec(
      `insert into users (id, email, password, first_name, display_name, role, artist_id, loyalty_points, push_opt_in, pseudonym, is_seed, created_at)
       values ($1::uuid, $2, '!', $3, $4, $5, $6, 340, true, 'FAN-' || upper(substr(md5(($1::uuid)::text), 1, 4)), true, '2026-01-15T10:00:00Z')
       on conflict (id) do nothing`,
      [id, `${role}-${id.slice(0, 8)}@placeholder.arcadia.test`, first, display, role, artist],
    );
  }

  // ---- 48,200 fans: the demo fan (Silver) plus 48,199 generated, with exact tier counts
  await q.exec(
    `insert into users (id, email, password, first_name, display_name, city, role, loyalty_points, push_opt_in, pseudonym, is_seed, created_at)
     select md5('fan-' || n)::uuid,
            'fan-' || lpad(n::text, 5, '0') || '@fans.arcadia.test', '!', 'Fan', 'Fan ' || n,
            (array['București','București','București','București','București','București','București',
                   'Cluj-Napoca','Cluj-Napoca','Cluj-Napoca','Iași','Iași','Timișoara','Timișoara',
                   'Chișinău','Chișinău','Constanța','Brașov','Sibiu','Craiova'])[1 + h32('city-' || n) % 20],
            'fan',
            case when r <= $1 then 500 + h32('pts-' || n) % 900
                 when r <= $1 + $2 then 200 + h32('pts-' || n) % 300
                 else h32('pts-' || n) % 200 end,
            h32('push-' || n) % 100 < 86,
            'FAN-' || upper(substr(md5('fan-' || n), 1, 4)),
            true,
            -- 7% joined this quarter, the rest over the two years before
            case when h32('new-' || n) % 100 < 7
                 then timestamptz '2026-12-11T12:00:00Z' - (h32('age-' || n) % 71) * interval '1 day'
                 else timestamptz '2026-10-01T12:00:00Z' - (h32('age-' || n) % 700) * interval '1 day' end
     from (select n, row_number() over (order by md5('tier-' || n)) as r from generate_series(1, $3::int) n) s
     on conflict (id) do nothing`,
    [TIERS.gold, TIERS.silver - 1, FAN_COUNT - 1],
  );

  // ---- orders: daily plan from Node (a few thousand rows), expansion in SQL
  await q.exec(`create temp table seed_daily (event_id uuid, day date, ticket_type text, label text, price int, fee int, tickets int) on commit drop`);
  const rows = EVENTS.flatMap((e) =>
    dailyPlan(e).map((r) => {
      const t = e.types.find((x) => x.key === r.type)!;
      return { e: e.id, d: r.day, k: t.key, l: t.label, p: t.price, f: e.fee, n: r.tickets };
    }),
  );
  await q.exec(
    `insert into seed_daily select * from unnest($1::uuid[], $2::date[], $3::text[], $4::text[], $5::int[], $6::int[], $7::int[])`,
    [rows.map((r) => r.e), rows.map((r) => r.d), rows.map((r) => r.k), rows.map((r) => r.l), rows.map((r) => r.p), rows.map((r) => r.f), rows.map((r) => r.n)],
  );

  // Buyers are picked with weights Gold 3, Silver 1.5, Fan 1.
  await q.exec(
    `create temp table seed_pool on commit drop as
     select (row_number() over (order by md5('pool-' || u.id || '-' || g)))::int as idx, u.id as user_id, u.email
     from users u cross join lateral generate_series(1, case when u.loyalty_points >= 500 then 6 when u.loyalty_points >= 200 then 3 else 2 end) g
     where u.is_seed and u.role = 'fan' and u.id <> $1`,
    [USER.fanDemo],
  );
  await q.exec(`create unique index on seed_pool (idx)`);

  await q.exec(
    `with t as (
       select d.*, i, (h32(d.event_id::text || d.day || d.ticket_type) % 21)::int as off
       from seed_daily d cross join lateral generate_series(1, d.tickets) i
     ), o as (
       -- group tickets into orders of 1–4, mostly 2
       select event_id, day, ticket_type, price, fee,
              ((i - 1 + off) / 21) * 10 + (array[0,0,1,1,2,3,3,4,4,4,5,5,6,6,7,7,7,7,8,8,9])[((i - 1 + off) % 21) + 1] as ord,
              count(*)::int as qty
       from t group by 1, 2, 3, 4, 5, 6
     ), k as (
       select o.*, event_id::text || '|' || day || '|' || ticket_type || '|' || ord as key from o
     ), p as (
       select k.*, pool.user_id, pool.email,
              h32('chan-' || key) % 100 < 55 as ext,
              h32('match-' || key) % 100 < 70 as matched
       from k join seed_pool pool on pool.idx = 1 + (h32('buyer-' || key) % (select count(*) from seed_pool))::int
     )
     insert into orders (id, user_id, event_id, channel, external_seller, buyer_email, ticket_type, qty, unit_price_lei, total_lei, is_seed, created_at)
     select md5('order-' || key)::uuid,
            case when ext then null else user_id end,
            event_id,
            case when ext then 'external' else 'fan_app' end,
            case when ext then (array['Ticketa', 'Ticketa', 'BiletOK', 'BiletOK', 'Venue box office'])[1 + h32('seller-' || key) % 5] end,
            case when ext and matched then email
                 when ext then 'buyer-' || substr(md5('ext-' || key), 1, 10) || '@mail.example' end,
            ticket_type, qty, price, qty * price + fee, true,
            (day::timestamp + interval '9 hours' + (h32('time-' || key) % 50400) * interval '1 second') at time zone 'Europe/Bucharest'
     from p`,
  );

  // The demo fan holds 2 tickets for Mira Vale · București: hand over one seeded order of two.
  await q.exec(
    `update orders set user_id = $1 where id = (
       select id from orders where event_id = $2 and channel = 'fan_app' and ticket_type = 'ga' and qty = 2 and is_seed order by id limit 1)`,
    [USER.fanDemo, eventByKey('mira-buc').id],
  );

  // Add-ons on Fan app orders, by tier (SEED §4).
  await q.exec(
    `insert into order_addons (order_id, addon_id, price_lei)
     select o.id, a.id, a.price_lei
     from orders o join users u on u.id = o.user_id cross join addons a
     where o.is_seed and o.channel = 'fan_app'
       and h32('addon-' || o.id || a.id) % 100 < case tier_of(u.loyalty_points)
         when 'Gold'   then case a.id when 'vip' then 55 when 'after' then 40 else 20 end
         when 'Silver' then case a.id when 'vip' then 38 when 'after' then 28 else 12 end
         else               case a.id when 'vip' then 20 when 'after' then 16 else 6 end end
     on conflict do nothing`,
  );
  await q.exec(
    `update orders o set total_lei = o.total_lei + s.extra
     from (select order_id, sum(price_lei)::int as extra from order_addons group by 1) s
     where s.order_id = o.id and o.is_seed`,
  );

  await q.exec(
    `insert into tickets (id, user_id, event_id, order_id, ticket_type, label, status, seat_index, is_seed, created_at)
     select md5('ticket-' || o.id || '-' || g)::uuid, o.user_id, o.event_id, o.id, o.ticket_type,
            (select tt->>'label' from jsonb_array_elements(e.ticket_types) tt where tt->>'key' = o.ticket_type),
            'valid', g, true, o.created_at
     from orders o join events e on e.id = o.event_id cross join lateral generate_series(1, o.qty) g
     where o.is_seed and o.channel = 'fan_app'`,
  );

  // ---- follows
  for (const a of ARTISTS) {
    const mira = a.key === 'mira-vale';
    await q.exec(
      `insert into follows (user_id, artist_id, is_seed, created_at)
       select id, $1::uuid, true, timestamptz '2026-12-01T12:00:00Z' - (h32('fday-' || $2::text || id) % 300) * interval '1 day'
       from users where is_seed and role = 'fan' and id <> $4::uuid
       order by md5('follow-' || $2::text || '-' || id) limit $3::int
       on conflict do nothing`,
      [artistId(a.key), a.key, FOLLOWS[a.key] - (mira ? 1 : 0), USER.fanDemo],
    );
  }
  await q.exec(`insert into follows (user_id, artist_id, is_seed, created_at) values ($1, $2, true, '2026-06-01T12:00:00Z') on conflict do nothing`, [
    USER.fanDemo,
    artistId('mira-vale'),
  ]);

  // ---- make the Iași bundle audience exactly 3,120
  const args = [artistId('mira-vale'), eventByKey('mira-iasi').id];
  const audience = (await q.query<{ id: string }>(AUDIENCE_SQL, args)).length;
  const gap = IASI_AUDIENCE - audience;
  if (gap > 0) {
    await q.exec(
      `insert into follows (user_id, artist_id, is_seed, created_at)
       select u.id, $1, true, timestamptz '2026-11-20T12:00:00Z' - (h32('topup-' || u.id) % 200) * interval '1 day'
       from users u
       where u.is_seed and u.role = 'fan' and u.push_opt_in
         and u.id not in (${AUDIENCE_SQL})
         and u.id not in (select o.user_id from orders o where o.event_id = $2 and o.user_id is not null)
         and lower(u.email) not in (select lower(o.buyer_email) from orders o where o.event_id = $2 and o.buyer_email is not null)
       order by md5('topup-' || u.id) limit ${gap}
       on conflict do nothing`,
      args,
    );
  } else if (gap < 0) {
    await q.exec(
      `update users set push_opt_in = false where id in (
         select id from (${AUDIENCE_SQL}) a where a.id <> '${USER.fanDemo}' order by md5('trim-' || a.id) limit ${-gap})`,
      args,
    );
  }
  const final = (await q.query(AUDIENCE_SQL, args)).length;
  if (final !== IASI_AUDIENCE) throw new Error(`Iași audience is ${final}, expected ${IASI_AUDIENCE}`);
  console.log(`[seed core] Iași audience ${audience} → ${final} (${gap >= 0 ? 'top-up follows' : 'push opt-outs'}: ${Math.abs(gap)})`);
}

export const coreSeed: SeedModule = { name: 'core', version: '1', run };
