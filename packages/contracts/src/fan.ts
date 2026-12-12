import { z } from 'zod';

// Fan app shapes (API.md §1). Money is whole lei; labels are ready to show.
const Tier = z.enum(['Gold', 'Silver', 'Fan']);
const OfferKind = z.enum(['early_access', 'perk', 'discount', 'bundle']);

export const FanOfferSummary = z.object({
  id: z.string(), kind: OfferKind, title: z.string(), detail: z.string(), endsAt: z.string(), discountPct: z.number().nullable(), ticketType: z.string().nullable(),
});
export type FanOfferSummary = z.infer<typeof FanOfferSummary>;

export const FanEvent = z.object({
  id: z.string(), artistId: z.string(), artist: z.string(), title: z.string().nullable(), venue: z.string(), city: z.string(), startsAt: z.string(),
  weekday: z.string(), day: z.string(), month: z.string(), monthLong: z.string(), doors: z.string(), priceLei: z.number(), priceLabel: z.string(),
  soldOut: z.boolean(), sellingFast: z.boolean(), presale: z.boolean(), following: z.boolean(), owned: z.number(), offer: FanOfferSummary.nullable(),
});
export type FanEvent = z.infer<typeof FanEvent>;

export const Addon = z.object({ id: z.string(), title: z.string(), detail: z.string(), priceLei: z.number(), priceLabel: z.string(), featured: z.boolean() });
export type Addon = z.infer<typeof Addon>;

export const FanEventDetail = FanEvent.extend({
  about: z.string(), feeLei: z.number(),
  ticketTypes: z.array(z.object({ key: z.string(), label: z.string(), description: z.string(), priceLei: z.number(), priceLabel: z.string(), soldOut: z.boolean() })),
  addons: z.array(Addon),
});
export type FanEventDetail = z.infer<typeof FanEventDetail>;

export const EventsQuery = z.strictObject({ city: z.string().max(60).optional(), artistId: z.guid().optional(), scope: z.enum(['upcoming', 'mine']).default('upcoming') });
export type EventsQuery = z.infer<typeof EventsQuery>;
export const FanEvents = z.object({ cities: z.array(z.string()), events: z.array(FanEvent) });
export type FanEvents = z.infer<typeof FanEvents>;

export const HomeOffer = FanOfferSummary.extend({ eventId: z.string(), artist: z.string(), city: z.string() });
export const FanHome = z.object({
  greetingName: z.string(), tier: Tier, points: z.number(), city: z.string(),
  nextShow: FanEvent.extend({ tickets: z.number(), addonsLabel: z.string().nullable() }).nullable(),
  comingUp: z.array(FanEvent), offers: z.array(HomeOffer),
  moments: z.object({ count: z.number(), fromLabel: z.string() }).nullable(), inboxUnread: z.number(),
});
export type FanHome = z.infer<typeof FanHome>;

/** Several ticket types in one order. Use either `lines` or `ticketType` + `qty`. */
export const OrderLine = z.strictObject({ ticketType: z.string().min(1).max(40), qty: z.number().int().min(1).max(8) });
export type OrderLine = z.infer<typeof OrderLine>;
const oneForm = (b: { lines?: OrderLine[]; ticketType?: string; qty?: number }, ctx: z.RefinementCtx) => {
  const hasLines = Boolean(b.lines?.length);
  if (hasLines === Boolean(b.ticketType || b.qty)) ctx.addIssue({ code: 'custom', message: 'Send either lines, or ticketType and qty' });
  else if (!hasLines && !(b.ticketType && b.qty)) ctx.addIssue({ code: 'custom', message: 'Send ticketType and qty' });
  else if (hasLines && b.lines!.reduce((s, l) => s + l.qty, 0) > 8) ctx.addIssue({ code: 'custom', message: 'At most 8 tickets per order' });
};
export const QuoteBody = z.strictObject({
  eventId: z.guid(), ticketType: z.string().min(1).max(40).optional(), qty: z.number().int().min(1).max(8).optional(), lines: z.array(OrderLine).max(6).optional(),
  addonIds: z.array(z.string().max(40)).max(10).default([]), offerId: z.guid().optional(),
}).superRefine(oneForm);
export type QuoteBody = z.infer<typeof QuoteBody>;
export const Quote = z.object({
  lines: z.array(z.object({ label: z.string(), amount: z.number(), amountLabel: z.string(), strong: z.boolean() })), total: z.number(), totalLabel: z.string(), pointsToEarn: z.number(),
});
export type Quote = z.infer<typeof Quote>;

export const OrderBody = z.strictObject({
  eventId: z.guid(), ticketType: z.string().min(1).max(40).optional(), qty: z.number().int().min(1).max(8).optional(), lines: z.array(OrderLine).max(6).optional(),
  addonIds: z.array(z.string().max(40)).max(10).default([]),
  payMethod: z.enum(['apple', 'google', 'saved', 'new']),
}).superRefine(oneForm);
export type OrderBody = z.infer<typeof OrderBody>;
export const ClaimBody = z.strictObject({ qty: z.number().int().min(1).max(8), ticketType: z.string().min(1).max(40).optional(), addonIds: z.array(z.string().max(40)).max(10).optional() });
export type ClaimBody = z.infer<typeof ClaimBody>;
export const OrderResult = z.object({
  /** The first order row; an order with several ticket types is stored as one row per type. */
  orderId: z.string(), orderIds: z.array(z.string()), eventId: z.string(), ticketIds: z.array(z.string()), totalLei: z.number(), totalLabel: z.string(), pointsEarned: z.number(), tier: Tier, points: z.number(),
});
export type OrderResult = z.infer<typeof OrderResult>;

export const FanTicket = z.object({
  id: z.string(), label: z.string(), ticketType: z.string(), status: z.enum(['valid', 'transferred', 'used']), seatIndex: z.number(), extras: z.array(z.string()),
  /** "Ticket 1 of 2" within the fan's tickets for the show. */
  position: z.string(),
});
export type FanTicket = z.infer<typeof FanTicket>;
export const FanTicketGroup = z.object({ event: FanEvent, tickets: z.array(FanTicket) });
export type FanTicketGroup = z.infer<typeof FanTicketGroup>;
export const TicketsQuery = z.strictObject({ scope: z.enum(['upcoming', 'past']).default('upcoming') });
/** One ticket with its show and the QR payload (ticket id + signature). */
export const FanTicketDetail = FanTicket.extend({ event: FanEvent, qr: z.string(), holder: z.string() });
export type FanTicketDetail = z.infer<typeof FanTicketDetail>;

export const InboxItem = z.object({
  id: z.string(), kind: z.enum(['push', 'offer', 'news', 'footage', 'show']), title: z.string(), body: z.string(), createdAt: z.string(), readAt: z.string().nullable(),
  artist: z.string().nullable(), eventId: z.string().nullable(), offerId: z.string().nullable(), mediaId: z.string().nullable(),
});
export type InboxItem = z.infer<typeof InboxItem>;
export const Inbox = z.object({ items: z.array(InboxItem), unread: z.number() });
export type Inbox = z.infer<typeof Inbox>;

export const FanOffer = FanOfferSummary.extend({
  eventId: z.string(), event: FanEvent, perFanLimit: z.number(), remainingForYou: z.number(), capLeft: z.number().nullable(), claimed: z.boolean(),
  /** Extra: what the claim sheet needs without a second call. */
  open: z.boolean(), loyaltyBonus: z.number(),
  ticketTypes: z.array(z.object({ key: z.string(), label: z.string(), priceLei: z.number(), priceLabel: z.string(), soldOut: z.boolean() })),
});
export type FanOffer = z.infer<typeof FanOffer>;

export const FanArtist = z.object({
  id: z.string(), name: z.string(), genre: z.string().nullable(), following: z.boolean(), followers: z.number(),
  nextShow: z.object({ eventId: z.string(), city: z.string(), startsAt: z.string() }).nullable(),
});
export type FanArtist = z.infer<typeof FanArtist>;
export const FanArtistProfile = FanArtist.extend({
  bio: z.string().nullable(), upcoming: z.array(FanEvent), latestRelease: z.object({ title: z.string(), releasedOn: z.string(), kind: z.string() }).nullable(),
});
export type FanArtistProfile = z.infer<typeof FanArtistProfile>;

export const Loyalty = z.object({
  tier: Tier, points: z.number(), toNext: z.number().nullable(), nextTier: z.string().nullable(), perks: z.array(z.string()),
  /** What the next tier adds, shown locked. Empty at Gold. */
  nextPerks: z.array(z.string()),
  /** Tier thresholds, for the progress bar ("Fan 0 · Silver 200 · Gold 500"). */
  tiers: z.array(z.object({ name: Tier, from: z.number() })),
  /** Newest first, at most 20: where the points came from. */
  history: z.array(z.object({ id: z.string(), label: z.string(), detail: z.string(), points: z.number(), at: z.string() })),
  howToEarn: z.array(z.object({ label: z.string(), points: z.number() })),
});
export type Loyalty = z.infer<typeof Loyalty>;
