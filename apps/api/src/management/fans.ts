import { BadRequestException } from '@nestjs/common';
import type { AuthUser } from '../core/auth';
import { demoToday } from '../core/clock';
import { db } from '../core/db';
import { management } from '../contracts';
import { phraseFacts } from './ai';
import { draftCampaign } from './campaigns';
import { DEMO_DATA, echo, fmt, inRange, pct, Range, upper } from './filters';
import { loadEvents } from './metrics';
import { loadTemplates } from './templates';

const TIERS = ['Gold', 'Silver', 'Fan'] as const;

export async function fansOverview(r: Range): Promise<management.FansOverview> {
  const today = demoToday();
  const [users, fresh, active, repeat, following, attend, offers, spend, cities, top, vip, gap, events] = await Promise.all([
    db.query<{ tier: string; n: number }>(`select tier_of(loyalty_points) as tier, count(*)::int as n from users where role = 'fan' and deleted_at is null group by 1`),
    db.one<{ n: number }>(`select count(*)::int as n from users where role = 'fan' and deleted_at is null and ${inRange('created_at', 1, 2)}`, [r.from, upper(r.to)]),
    // Active: bought, followed or opened a Fan app message in the last 30 days.
    db.one<{ n: number }>(
      `select count(*)::int as n from (
         select u.id from sales_orders o join users u on u.id = o.user_id or (o.user_id is null and lower(u.email) = lower(o.buyer_email))
           where o.created_at >= ($1::date - 30)::timestamp at time zone 'Europe/Bucharest'
         union select user_id from follows where created_at >= ($1::date - 30)::timestamp at time zone 'Europe/Bucharest'
         union select user_id from campaign_events where type = 'opened' and at >= ($1::date - 30)::timestamp at time zone 'Europe/Bucharest' and (visible_at is null or visible_at <= now())
       ) x join users u on u.id = x.id where u.role = 'fan'`, [today]),
    db.one<{ attendees: number; repeat: number }>(`select count(*)::int as attendees, count(*) filter (where n >= 2)::int as repeat from (select user_id, count(*) as n from past_attendance group by 1) x`),
    db.one<{ n: number }>(`select count(distinct f.user_id)::int as n from follows f join users u on u.id = f.user_id where u.role = 'fan'`),
    db.query<{ tier: string; shows: number; with_addon: number }>(
      `select tier_of(u.loyalty_points) as tier, count(*)::int as shows, count(*) filter (where a.addons > 0)::int as with_addon from past_attendance a join users u on u.id = a.user_id group by 1`),
    db.query<{ tier: string; delivered: number; converted: number }>(
      `select tier_of(u.loyalty_points) as tier, count(*) filter (where e.type = 'delivered')::int as delivered, count(*) filter (where e.type = 'converted')::int as converted
       from campaign_events e join campaigns c on c.id = e.campaign_id and c.type = 'offer' join users u on u.id = e.user_id
       where e.visible_at is null or e.visible_at <= now() group by 1`),
    db.query<{ tier: string; total: number; qty: number }>(
      `select tier_of(u.loyalty_points) as tier, sum(o.total_lei)::bigint as total, sum(o.qty)::int as qty
       from sales_orders o join users u on u.id = o.user_id or (o.user_id is null and lower(u.email) = lower(o.buyer_email)) group by 1`),
    db.query<{ city: string; listeners: number }>(
      `select c.city, sum(c.listeners)::int as listeners from analytics_artist_cities c join artists a on a.id = c.artist_id
       where c.channel = 'spotify' and ($1::uuid[] is null or a.id = any($1)) group by 1 order by 2 desc limit 6`, [r.artistIds]),
    db.query<{ tag: string; tier: string; shows: number; addons: number; upcoming: number }>(
      `select u.pseudonym as tag, tier_of(u.loyalty_points) as tier, x.shows, x.addons,
              coalesce((select sum(o.qty) from orders o join events e on e.id = o.event_id where o.user_id = u.id and e.starts_at >= $1::date), 0)::int as upcoming
       from (select user_id, count(*)::int as shows, sum(addons)::int as addons from past_attendance group by 1 order by 2 desc, 3 desc, 1 limit 5) x
       join users u on u.id = x.user_id order by x.shows desc, x.addons desc`, [today]),
    db.query<{ tier: string; orders: number; vip: number }>(
      `select tier_of(u.loyalty_points) as tier, count(*)::int as orders,
              count(*) filter (where exists (select 1 from order_addons oa where oa.order_id = o.id and oa.addon_id = 'vip'))::int as vip
       from sales_orders o join users u on u.id = o.user_id where o.channel = 'fan_app' group by 1`),
    // How much likelier a follower is to have been at their artist's shows than a non-follower.
    db.one<{ follower_rate: number; other_rate: number }>(
      `with s as (
         select ps.id, ps.artist_id,
                (select count(*) from past_attendance pa join follows f on f.user_id = pa.user_id and f.artist_id = ps.artist_id where pa.show_id = ps.id) as fol,
                (select count(*) from past_attendance pa where pa.show_id = ps.id) as total_att,
                (select count(*) from follows f where f.artist_id = ps.artist_id) as followers
         from past_shows ps
       )
       select sum(fol)::float / nullif(sum(followers), 0) as follower_rate,
              sum(total_att - fol)::float / nullif(sum((select count(*) from users where role = 'fan') - followers), 0) as other_rate from s`),
    loadEvents({ upcomingOnly: true }),
  ]);

  const total = users.reduce((s, u) => s + u.n, 0);
  const by = (tier: string) => users.find((u) => u.tier === tier)?.n ?? 0;
  const vipPct = (tier: string) => {
    const v = vip.find((x) => x.tier === tier);
    return v ? pct(v.vip, v.orders, 0) : null;
  };
  const ratio = gap?.follower_rate && gap.other_rate ? Math.round((gap.follower_rate / gap.other_rate) * 10) / 10 : null;
  const noShow = cities.find((c) => !events.some((e) => e.city === c.city || c.city.startsWith(e.city + '-') || e.city.startsWith(c.city)));
  const facts = [
    vipPct('Gold') != null && vipPct('Fan') != null ? `Gold fans add a VIP upgrade to ${vipPct('Gold')}% of their Fan app orders; Fan-tier fans to ${vipPct('Fan')}%.` : '',
    ratio ? `Fans who follow an artist were at that artist's shows ${ratio} times as often as fans who do not.` : '',
    noShow ? `${noShow.city} is a top streaming city across the roster (about ${fmt.k(noShow.listeners)} Spotify listeners) with no show on sale.` : '',
  ];
  return {
    demoData: DEMO_DATA, filters: echo(r),
    kpis: {
      users: { value: total, newInPeriod: fresh?.n ?? 0, growthPct: total - (fresh?.n ?? 0) > 0 ? pct(fresh?.n ?? 0, total - (fresh?.n ?? 0)) : null },
      active30: { value: active?.n ?? 0, pct: pct(active?.n ?? 0, total) },
      repeat: { pct: pct(repeat?.repeat ?? 0, repeat?.attendees ?? 0), attendees: repeat?.attendees ?? 0 },
      gold: { value: by('Gold'), pct: pct(by('Gold'), total) },
      following: { value: following?.n ?? 0, pct: pct(following?.n ?? 0, total) },
    },
    tiers: TIERS.map((tier) => {
      const a = attend.find((x) => x.tier === tier);
      const o = offers.find((x) => x.tier === tier);
      const s = spend.find((x) => x.tier === tier);
      return {
        tier, users: by(tier), sharePct: pct(by(tier), total), showsPerYear: by(tier) ? Math.round(((a?.shows ?? 0) / by(tier)) * 10) / 10 : 0,
        addonAttachPct: pct(a?.with_addon ?? 0, a?.shows ?? 0), offerConversionPct: o && o.delivered ? pct(o.converted, o.delivered) : null,
        avgSpendLei: s && s.qty ? Math.round(Number(s.total) / s.qty) : null,
      };
    }),
    cities, citiesLabel: 'Spotify listeners by city. Streaming data only: where ticket buyers live is not tracked.',
    topFans: top.map((t) => ({ ...t, tier: t.tier as (typeof TIERS)[number] })), insights: await phraseFacts(facts),
  };
}

/** A Gold-only draft for the show furthest behind its usual pace. */
export async function goldOffer(user: AuthUser): Promise<management.Campaign> {
  const templates = (await loadTemplates({ enabledOnly: true })).filter((t) => t.type === 'offer');
  const t = templates.find((x) => x.audience.tiers.length === 1 && x.audience.tiers[0] === 'Gold');
  if (!t) throw new BadRequestException('No Gold-only offer template is switched on');
  const events = (await loadEvents({ upcomingOnly: true })).filter((e) => e.pace != null && e.status !== 'sold_out' && e.daysOut >= t.guardrails.no_offers_last_days);
  const target = events.sort((a, b) => a.pace! - b.pace!)[0];
  if (!target) throw new BadRequestException('There is no show on sale to make an offer for');
  return draftCampaign({ templateId: t.id, eventId: target.id }, user);
}
