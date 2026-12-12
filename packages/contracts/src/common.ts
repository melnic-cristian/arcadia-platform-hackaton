import { z } from 'zod';

export const Role = z.enum(['fan', 'manager', 'scout', 'artist']);
export type Role = z.infer<typeof Role>;

export const AppId = z.enum(['fan', 'management', 'scout', 'artist']);
export type AppId = z.infer<typeof AppId>;

/** Which roles may sign in to which app (ARCHITECTURE §5). */
export const APP_ROLES: Record<AppId, Role[]> = {
  fan: ['fan', 'manager'],
  management: ['manager'],
  scout: ['scout', 'manager'],
  artist: ['artist'],
};

export const Tier = z.enum(['Gold', 'Silver', 'Fan']);
export type Tier = z.infer<typeof Tier>;

export const tierOf = (points: number): Tier => (points >= 500 ? 'Gold' : points >= 200 ? 'Silver' : 'Fan');

export const Metric = z.object({
  value: z.number(),
  change: z.number().nullish(),
  changeWindow: z.enum(['24h', '7d', '28d', '30d', '90d', 'period']).nullish(),
  source: z.string(),
  demo: z.boolean(),
  at: z.string().nullish(),
});
export type Metric = z.infer<typeof Metric>;

export const AiText = z.object({ text: z.string(), ai: z.boolean() });
export type AiText = z.infer<typeof AiText>;

export const AiBullets = z.object({
  bullets: z.array(z.string()),
  ai: z.boolean(),
  label: z.enum(['AI read', 'From your data']),
});
export type AiBullets = z.infer<typeof AiBullets>;

export const Period = z.enum(['today', 'week', 'month', 'quarter', '90d', '28d', 'custom', 'sales_window']);
export type Period = z.infer<typeof Period>;

export const Filters = z.object({
  period: Period,
  label: z.string(),
  prevLabel: z.string().nullable(),
  from: z.string(),
  to: z.string(),
});
export type Filters = z.infer<typeof Filters>;

export const Ok = z.object({ ok: z.literal(true) });
export const ApiErrorBody = z.object({ statusCode: z.number(), message: z.string(), error: z.string().optional() });
