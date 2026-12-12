import { z } from 'zod';

/**
 * Every domain event type (FLOWS §0). Shared by append: each domain adds its block.
 */
export const EVENT_TYPES = [
  // platform / onboarding
  'artist.signed',
  'artist.invite_sent',
  'artist.invite_opened',
  'artist.joined',
  'artist.profile_updated',
  'artist.platform_connected',
  'artist.onboarding_step',
  'artist.fan_page_created',
  'demo.reset',
  // management
  'event.created',
  'event.updated',
  'schedule.updated',
  'campaign.sent',
  'news.analysed',
  // fan
  'order.created',
  'offer.claimed',
  'follow.changed',
  // scout
  'scout.stage_changed',
  'scout.outreach_logged',
  'scout.spike',
  // footage
  'footage.uploaded',
  'footage.scanned',
  'footage.match',
] as const;
export const EventType = z.enum(EVENT_TYPES);
export type EventType = z.infer<typeof EventType>;

export const DomainEvent = z.object({
  id: z.number().int(),
  type: z.string(),
  payload: z.record(z.string(), z.unknown()),
  at: z.string(),
});
export type DomainEvent = z.infer<typeof DomainEvent>;

export const Badges = z.object({
  inboxUnread: z.number().int().optional(),
  newFootage: z.number().int().optional(),
  spikesToday: z.number().int().optional(),
  onboardingPending: z.number().int().optional(),
});
export type Badges = z.infer<typeof Badges>;

export const Sync = z.object({
  cursor: z.number().int(),
  events: z.array(DomainEvent),
  more: z.boolean(),
  badges: Badges,
});
export type Sync = z.infer<typeof Sync>;

export const SyncQuery = z.strictObject({ since: z.coerce.number().int().min(0).default(0) });
