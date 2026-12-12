import type { SeedModule } from '../src/core/boot';
import type { Q } from '../src/core/db';
import { seedId } from '../src/core/ids';
import { ARTISTS, EVENTS, artistId, eventByKey } from './core-data';
import { PAST_CAMPAIGNS, PAST_SHOWS, SCHEDULE_EXTRA, TEMPLATES, TOUR_MANAGER, pastCampaignId, pastShowId } from './management-data';

function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const t = (h * 60 + m + minutes) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

async function pastShows(q: Q): Promise<void> {
  await q.exec(`delete from past_attendance`);
  for (const [artist, city, venue, date, capacity] of PAST_SHOWS) {
    await q.exec(
      `insert into past_shows (id, artist_id, city, venue, show_date, capacity) values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do update set city = excluded.city, venue = excluded.venue, show_date = excluded.show_date, capacity = excluded.capacity`,
      [pastShowId(artist, date), artistId(artist), city, venue, date, capacity],
    );
  }
  // Each fan goes to k shows (k by tier); shows are drawn without replacement, weighted by
  // capacity and ×3 when the fan follows the artist (SEED §6).
  await q.exec(
    `with fans as (
       select u.id, tier_of(u.loyalty_points) as tier, h32('att-k-' || u.id) % 100 as r
       from users u where u.is_seed and u.role = 'fan'
     ), k as (
       select id, tier, case tier
         when 'Gold'   then case when r < 12 then 2 when r < 34 then 3 when r < 61 then 4 when r < 81 then 5 when r < 93 then 6 else 7 end
         when 'Silver' then case when r < 9 then 0 when r < 36 then 1 when r < 69 then 2 when r < 88 then 3 when r < 97 then 4 else 5 end
         else               case when r < 38 then 0 when r < 85 then 1 when r < 97 then 2 else 3 end end as k
       from fans
     ), ranked as (
       select k.id, k.tier, k.k, s.id as show_id,
              row_number() over (partition by k.id order by
                -ln((h32('att-' || k.id || s.id) % 1000000 + 1) / 1000001.0)
                / (s.capacity * case when f.user_id is not null then 3 else 1 end)) as rn
       from k cross join past_shows s
       left join follows f on f.user_id = k.id and f.artist_id = s.artist_id
       where k.k > 0
     )
     insert into past_attendance (show_id, user_id, addons)
     select show_id, id,
            case when h32('att-addon-' || id || show_id) % 100 < case tier when 'Gold' then 62 when 'Silver' then 41 else 22 end
                 then 1 + (h32('att-addon2-' || id || show_id) % 100 < 25)::int else 0 end
     from ranked where rn <= k`,
  );
  // No show above 63% of capacity in Fan app attendees.
  await q.exec(
    `delete from past_attendance pa using (
       select a.show_id, a.user_id, row_number() over (partition by a.show_id order by md5('att-trim-' || a.user_id || a.show_id)) as rn, s.capacity
       from past_attendance a join past_shows s on s.id = a.show_id
     ) x
     where x.show_id = pa.show_id and x.user_id = pa.user_id and x.rn > floor(x.capacity * 0.63)`,
  );
}

async function templates(q: Q): Promise<void> {
  for (const t of TEMPLATES) {
    const snapshot = JSON.stringify({ name: t.name, type: t.type, enabled: true, triggers: t.triggers, audience: t.audience, offer: t.offer, message: t.message, guardrails: t.guardrails });
    // Seeded once: a template the manager has edited is never overwritten (only its snapshot, used by the reset).
    await q.exec(
      `insert into action_templates (id, name, type, enabled, triggers, audience, offer, message, guardrails, is_seed, seed_snapshot, created_at)
       values ($1, $2, $3, true, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, true, $9::jsonb, '2025-06-01T09:00:00Z')
       on conflict (id) do update set
         seed_snapshot = excluded.seed_snapshot,
         name = case when action_templates.updated_at is null then excluded.name else action_templates.name end,
         triggers = case when action_templates.updated_at is null then excluded.triggers else action_templates.triggers end,
         audience = case when action_templates.updated_at is null then excluded.audience else action_templates.audience end,
         offer = case when action_templates.updated_at is null then excluded.offer else action_templates.offer end,
         message = case when action_templates.updated_at is null then excluded.message else action_templates.message end,
         guardrails = case when action_templates.updated_at is null then excluded.guardrails else action_templates.guardrails end`,
      [t.id, t.name, t.type, JSON.stringify(t.triggers), JSON.stringify(t.audience), t.offer ? JSON.stringify(t.offer) : null, JSON.stringify(t.message), JSON.stringify(t.guardrails), snapshot],
    );
  }
}

async function pastCampaigns(q: Q): Promise<void> {
  await q.exec(`update orders set campaign_id = null where is_seed and campaign_id is not null`);
  await q.exec(`delete from campaigns where is_seed`);
  for (const c of PAST_CAMPAIGNS) {
    const id = pastCampaignId(c.key);
    const tpl = TEMPLATES.find((t) => t.id === c.template)!;
    const event = c.event ? eventByKey(c.event) : null;
    const showId = c.pastShow ? pastShowId(c.artist, c.pastShow) : null;
    const sentAt = `${c.sent}T09:00:00Z`;
    const benchmark = {
      openRatePct: c.openRatePct,
      conversionByTier: c.conversion ? { Gold: c.conversion[0], Silver: c.conversion[1], Fan: c.conversion[2] } : null,
      label: c.label ?? null,
    };
    await q.exec(
      `insert into campaigns (id, template_id, event_id, artist_id, past_show_id, type, status, name, audience_rules, audience_count, offer, title, body,
                              channels, is_seed, benchmark, created_by, created_at, sent_at)
       values ($1, $2, $3, $4, $5, $6, 'sent', $7, $8::jsonb, $9, $10::jsonb, $11, $12, '["inbox"]', true, $13::jsonb, $14, $15, $15)`,
      [id, c.template, event?.id ?? null, artistId(c.artist), showId, tpl.type, c.name, JSON.stringify(tpl.audience), c.audience,
       tpl.offer ? JSON.stringify(tpl.offer) : null, c.title, c.body, JSON.stringify(benchmark), seedId('user-manager'), sentAt],
    );

    // Audience: the artist's followers in the template's tiers, topped up with other fans in those tiers when
    // there are not enough. Delivered 99%, opened at the recorded rate, buyers are a share of the openers.
    await q.exec(
      `create temp table seed_aud on commit drop as
       select u.id, tier_of(u.loyalty_points) as tier, h32($3::text || '-o-' || u.id) % 1000 as ro, h32($3::text || '-c-' || u.id) % 1000 as rc,
              h32($3::text || '-d-' || u.id) % 100 as rd, h32($3::text || '-t-' || u.id) % 259200 as secs
       from users u left join follows f on f.user_id = u.id and f.artist_id = $1
       where u.is_seed and u.role = 'fan' and u.push_opt_in and tier_of(u.loyalty_points) = any($2::text[])
       order by (f.user_id is null), md5($3::text || '-' || u.id) limit $4::int`,
      [artistId(c.artist), tpl.audience.tiers, c.key, c.audience],
    );
    await q.exec(
      `insert into campaign_events (campaign_id, user_id, type, at)
       select $1, id, 'delivered', $2::timestamptz + interval '1 minute' from seed_aud where rd < 99`,
      [id, sentAt],
    );
    await q.exec(
      `insert into campaign_events (campaign_id, user_id, type, at)
       select $1, id, 'opened', $2::timestamptz + (secs / 6) * interval '1 second' from seed_aud where rd < 99 and ro < $3`,
      [id, sentAt, Math.round(c.openRatePct * 10)],
    );
    if (c.conversion) {
      await q.exec(
        `insert into campaign_events (campaign_id, user_id, type, at)
         select $1, id, 'converted', $2::timestamptz + (secs / 4) * interval '1 second' + interval '40 minutes'
         from seed_aud
         where rd < 99 and ro < $6::int and rc < case tier when 'Gold' then $3::int when 'Silver' then $4::int else $5::int end`,
        [id, sentAt, ...c.conversion.map((r) => Math.round((r * 1000) / c.openRatePct)), Math.round(c.openRatePct * 10)],
      );
      if (event) {
        // Offers for a show that is still on sale: tag seeded Fan app orders from the three days after the send,
        // so campaign results and the event's sales curve agree.
        await q.exec(
          `update orders set campaign_id = $1 where id in (
             select id from orders where event_id = $2 and is_seed and channel = 'fan_app'
               and created_at >= $3::timestamptz and created_at < $3::timestamptz + interval '3 days'
             order by id limit 60)`,
          [id, event.id, sentAt],
        );
      }
    }
    await q.exec(`drop table seed_aud`);
  }
}

async function schedule(q: Q): Promise<void> {
  const upsert = `
    insert into artist_schedule (id, artist_id, event_id, kind, status, title, venue, city, starts_at, on_sale_at, set_time, day_plan, contacts, riders, is_seed, seed_snapshot, created_at)
    values ($1, $2, $3, $4, $5, $6::text, $7, $8, ($9 || ' ' || $10)::timestamp at time zone 'Europe/Bucharest',
            case when $11::text is null then null else ($11 || ' 10:00')::timestamp at time zone 'Europe/Bucharest' end,
            $12::text, $13::jsonb, $14::jsonb, $15::jsonb, true,
            jsonb_build_object('title', $6::text, 'set_time', $12::text, 'day_plan', $13::jsonb, 'contacts', $14::jsonb, 'riders', $15::jsonb),
            '2026-08-01T09:00:00Z')
    on conflict (id) do update set seed_snapshot = excluded.seed_snapshot,
      title = case when artist_schedule.updated_at is null then excluded.title else artist_schedule.title end,
      set_time = case when artist_schedule.updated_at is null then excluded.set_time else artist_schedule.set_time end,
      day_plan = case when artist_schedule.updated_at is null then excluded.day_plan else artist_schedule.day_plan end,
      contacts = case when artist_schedule.updated_at is null then excluded.contacts else artist_schedule.contacts end,
      riders = case when artist_schedule.updated_at is null then excluded.riders else artist_schedule.riders end,
      starts_at = excluded.starts_at, venue = excluded.venue, city = excluded.city, status = excluded.status`;
  for (const e of EVENTS) {
    const artist = ARTISTS.find((a) => a.key === e.artist)!;
    const iasi = e.key === 'mira-iasi' ? SCHEDULE_EXTRA.iasi : null;
    const setStart = addMinutes(e.doors, 90);
    const dayPlan = iasi?.dayPlan ?? [
      { time: addMinutes(e.doors, -150), title: 'Soundcheck', detail: '45 min' },
      { time: e.doors, title: 'Doors', detail: '' },
      { time: setStart, title: 'Your set', detail: '90 min' },
    ];
    await q.exec(upsert, [
      seedId('schedule-' + e.key), artistId(e.artist), e.id, 'show', 'on_sale', e.title ?? `${artist.name} · ${e.city}`, e.venue, e.city, e.date, e.doors, e.salesOpen,
      iasi?.setTime ?? `${setStart} – ${addMinutes(e.doors, 180)}`, JSON.stringify(dayPlan), JSON.stringify(iasi?.contacts ?? [TOUR_MANAGER]),
      JSON.stringify(iasi?.riders ?? [{ kind: 'Hospitality', status: 'approved', detail: 'Approved' }, { kind: 'Technical', status: 'approved', detail: 'Approved' }]),
    ]);
  }
  for (const s of SCHEDULE_EXTRA.scheduleOnly) {
    await q.exec(upsert, [
      seedId('schedule-' + s.key), artistId(s.artist), null, s.kind, s.status, s.title, s.venue, s.city, s.date, s.time, s.onSale, s.setTime,
      '[]', JSON.stringify([TOUR_MANAGER]), '[]',
    ]);
  }
}

async function run(q: Q): Promise<void> {
  await pastShows(q);
  await templates(q);
  await pastCampaigns(q);
  await schedule(q);
}

export const managementSeed: SeedModule = { name: 'management', version: '1', run };
