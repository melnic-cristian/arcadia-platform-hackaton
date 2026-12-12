import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../core/auth';
import { db, Q, tx } from '../core/db';
import { parse } from '../core/validate';
import { fan } from '../contracts';
import { emit } from '../platform/events.service';
import { addons as loadAddons, EventRow, lei, loadEvent, loadOffer, OfferRow, tierOf, typeLeft, view } from './events';

/** Points the app gives today: an order with an add-on, and an offer's own bonus (API.md §1). */
const ADDON_POINTS = 20;

interface Priced {
  unit: number; tickets: number; fee: number; total: number; points: number;
  addons: { id: string; title: string; price: number }[];
  lines: fan.Quote['lines'];
}

/** One place for prices, used by the quote, the order and the claim, so they can never disagree. */
async function price(e: EventRow, typeKey: string, qty: number, addonIds: string[], offer: OfferRow | null, q: Q = db): Promise<Priced> {
  const type = e.ticketTypes.find((t) => t.key === typeKey);
  if (!type) throw new BadRequestException('This ticket type does not exist for the show');
  if (offer?.ticket_type && offer.ticket_type !== typeKey) {
    const label = e.ticketTypes.find((t) => t.key === offer.ticket_type)?.label ?? offer.ticket_type;
    throw new BadRequestException(`This offer is for ${label} tickets`);
  }
  const all = await loadAddons(q);
  const ids = [...new Set(addonIds)];
  const unknown = ids.find((id) => !all.some((a) => a.id === id));
  if (unknown) throw new BadRequestException('This add-on does not exist');
  // A bundle offer includes the after-party.
  const included = offer?.kind === 'bundle' ? all.find((a) => a.id === 'after') : undefined;
  const chosen = all.filter((a) => ids.includes(a.id) && a.id !== included?.id).map((a) => ({ id: a.id, title: a.title, price: a.priceLei }));
  if (included) chosen.push({ id: included.id, title: included.title, price: 0 });

  const full = qty * type.price_lei;
  const discount = offer?.kind === 'discount' && offer.discount_pct ? Math.round((full * offer.discount_pct) / 100) : 0;
  const tickets = full - discount;
  const total = tickets + chosen.reduce((s, a) => s + a.price, 0) + e.feeLei;
  const line = (label: string, amount: number, strong = false, amountLabel = lei(amount)) => ({ label, amount, amountLabel, strong });
  const lines = [
    line(`${qty} × ${type.label}`, full),
    ...(discount ? [line(`Offer: ${offer!.discount_pct}% off`, -discount, false, `−${lei(discount)}`)] : []),
    ...chosen.map((a) => line(a.title, a.price, false, a.price === 0 ? 'Included' : lei(a.price))),
    line('Service fee', e.feeLei),
    line('Total', total, true),
  ];
  const points = (chosen.length ? ADDON_POINTS : 0) + (offer?.loyalty_bonus ?? 0);
  return { unit: Math.round(tickets / qty), tickets, fee: e.feeLei, total, points, addons: chosen, lines };
}

function usable(o: OfferRow | null, eventId: string): OfferRow {
  if (!o || o.event_id !== eventId) throw new NotFoundException('Offer not found');
  if (!o.open) throw new BadRequestException('This offer has ended');
  return o;
}

export async function quote(user: AuthUser, raw: unknown): Promise<fan.Quote> {
  const b = parse(fan.QuoteBody, raw);
  const e = await loadEvent(user.id, b.eventId);
  const offer = b.offerId ? usable(await loadOffer(user.id, b.offerId), e.id) : null;
  const p = await price(e, b.ticketType, b.qty, b.addonIds, offer);
  return { lines: p.lines, total: p.total, totalLabel: lei(p.total), pointsToEarn: p.points };
}

/** Writes the order, its add-ons, tickets and points. Runs inside the caller's transaction. */
async function place(q: Q, user: AuthUser, eventId: string, typeKey: string, qty: number, addonIds: string[], offerId: string | null): Promise<fan.OrderResult> {
  // One order at a time per show, so two fans cannot take the last seat.
  await q.one(`select id from events where id = $1 for update`, [eventId]);
  const e = await loadEvent(user.id, eventId, q);
  const offer = offerId ? usable(await loadOffer(user.id, offerId, q, true), e.id) : null;
  if (offer) {
    if (offer.redeemed_qty + qty > offer.per_fan_limit) {
      const left = offer.per_fan_limit - offer.redeemed_qty;
      throw new BadRequestException(left > 0 ? `You can claim ${left} more with this offer` : 'You have already used this offer');
    }
    if (offer.total_cap != null && offer.used + qty > offer.total_cap) throw new BadRequestException('This offer has been fully claimed');
  }
  const p = await price(e, typeKey, qty, addonIds, offer, q);
  const type = e.ticketTypes.find((t) => t.key === typeKey)!;
  if (typeLeft(e, typeKey) < qty) throw new BadRequestException(typeLeft(e, typeKey) > 0 ? `Only ${typeLeft(e, typeKey)} ${type.label} tickets are left` : `${type.label} is sold out`);

  const order = await q.one<{ id: string }>(
    `insert into orders (user_id, event_id, channel, buyer_email, ticket_type, qty, unit_price_lei, total_lei, campaign_id, offer_id)
     values ($1, $2, 'fan_app', $3, $4, $5, $6, $7, $8, $9) returning id`,
    [user.id, e.id, user.email, typeKey, qty, p.unit, p.total, offer?.campaign_id ?? null, offer?.id ?? null],
  );
  for (const a of p.addons) await q.exec(`insert into order_addons (order_id, addon_id, price_lei) values ($1, $2, $3)`, [order!.id, a.id, a.price]);
  const tickets = await q.query<{ id: string }>(
    `insert into tickets (user_id, event_id, order_id, ticket_type, label, seat_index)
     select $1::uuid, $2::uuid, $3::uuid, $4, $5, (select coalesce(max(seat_index), 0) from tickets where user_id = $1::uuid and event_id = $2::uuid) + g
     from generate_series(1, $6::int) g returning id`,
    [user.id, e.id, order!.id, typeKey, type.label, qty],
  );
  if (p.points) await q.exec(`insert into loyalty_ledger (user_id, points, reason, order_id) values ($1, $2, $3, $4)`, [user.id, p.points, offer ? 'offer' : 'addon', order!.id]);
  const u = await q.one<{ loyalty_points: number }>(`update users set loyalty_points = loyalty_points + $2::int, updated_at = now() where id = $1 returning loyalty_points`, [user.id, p.points]);

  if (offer) {
    await q.exec(`update offer_recipients set redeemed_at = now(), redeemed_qty = redeemed_qty + $3::int where offer_id = $1 and user_id = $2`, [offer.id, user.id, qty]);
    await q.exec(`update offers set redeemed = redeemed + $2::int where id = $1`, [offer.id, qty]);
    if (offer.campaign_id) {
      // The fan opened and bought: both show at once in the campaign results.
      await q.exec(
        `insert into campaign_events (campaign_id, user_id, type) select $1::uuid, $2::uuid, t from unnest(array['opened', 'converted']) t
         on conflict (campaign_id, user_id, type) do update set at = now(), visible_at = null`,
        [offer.campaign_id, user.id],
      );
    }
    await emit(q, 'offer.claimed', { roles: ['manager'] }, { offerId: offer.id, eventId: e.id, campaignId: offer.campaign_id });
  }
  await emit(q, 'order.created', { roles: ['manager'] }, { orderId: order!.id, eventId: e.id, campaignId: offer?.campaign_id ?? null, qty });
  return {
    orderId: order!.id, eventId: e.id, ticketIds: tickets.map((t) => t.id), totalLei: p.total, totalLabel: lei(p.total), pointsEarned: p.points,
    tier: tierOf(u!.loyalty_points), points: u!.loyalty_points,
  };
}

/** Demo checkout: no payment is taken, the order always goes through. */
export async function createOrder(user: AuthUser, raw: unknown): Promise<fan.OrderResult> {
  const b = parse(fan.OrderBody, raw);
  return tx((q) => place(q, user, b.eventId, b.ticketType, b.qty, b.addonIds, null));
}

export async function offerView(user: AuthUser, id: string): Promise<fan.FanOffer> {
  const o = await loadOffer(user.id, id);
  if (!o) throw new NotFoundException('Offer not found');
  const e = await loadEvent(user.id, o.event_id);
  const types = e.ticketTypes.filter((t) => !o.ticket_type || t.key === o.ticket_type);
  return {
    id: o.id, kind: o.kind, title: o.title, detail: o.detail, endsAt: o.window_end.toISOString(), discountPct: o.discount_pct, ticketType: o.ticket_type,
    eventId: e.id,
    event: { ...view(e), offer: null },
    perFanLimit: o.per_fan_limit, remainingForYou: Math.max(0, o.per_fan_limit - o.redeemed_qty), capLeft: o.total_cap == null ? null : Math.max(0, o.total_cap - o.used),
    claimed: o.redeemed_at != null, open: o.open, loyaltyBonus: o.loyalty_bonus,
    ticketTypes: types.map((t) => {
      const priceLei = o.kind === 'discount' && o.discount_pct ? Math.round(t.price_lei * (1 - o.discount_pct / 100)) : t.price_lei;
      return { key: t.key, label: t.label, priceLei, priceLabel: lei(priceLei), soldOut: typeLeft(e, t.key) <= 0 };
    }),
  };
}

export async function claimOffer(user: AuthUser, id: string, raw: unknown): Promise<fan.OrderResult> {
  const b = parse(fan.ClaimBody, raw);
  return tx(async (q) => {
    const o = await loadOffer(user.id, id, q);
    if (!o) throw new ForbiddenException('This offer is not for your account');
    const e = await loadEvent(user.id, o.event_id, q);
    // Default: the offer's ticket type, else the cheapest one with seats.
    const type = b.ticketType ?? o.ticket_type ?? [...e.ticketTypes].sort((x, y) => x.price_lei - y.price_lei).find((t) => typeLeft(e, t.key) >= b.qty)?.key ?? e.ticketTypes[0].key;
    return place(q, user, e.id, type, b.qty, b.addonIds ?? [], o.id);
  });
}
