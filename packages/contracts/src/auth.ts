import { z } from 'zod';
import { AppId, Role, Tier } from './common';

export const LoginBody = z.strictObject({
  email: z.string().email().max(255),
  password: z.string().min(1).max(200),
  app: AppId,
});
export type LoginBody = z.infer<typeof LoginBody>;

export const RegisterBody = z.strictObject({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().max(60).optional(),
  email: z.string().email().max(255),
  password: z.string().min(8).max(200).regex(/\d/, 'Password needs at least one number'),
  city: z.string().trim().min(1).max(60).optional(),
  followArtistIds: z.array(z.string().uuid()).max(20).optional(),
});
export type RegisterBody = z.infer<typeof RegisterBody>;

export const UpdateMeBody = z.strictObject({
  firstName: z.string().trim().min(1).max(60).optional(),
  city: z.string().trim().min(1).max(60).optional(),
  pushOptIn: z.boolean().optional(),
});
export type UpdateMeBody = z.infer<typeof UpdateMeBody>;

export const SessionUser = z.object({
  id: z.string().uuid(),
  email: z.string(),
  role: Role,
  displayName: z.string(),
  artistId: z.string().uuid().nullable(),
  tier: Tier.nullable(),
  points: z.number().int().nullable(),
  city: z.string().nullable(),
  pushOptIn: z.boolean().nullable(),
  footageOptIn: z.boolean().nullable(),
  hasFacePhoto: z.boolean().nullable(),
});
export type SessionUser = z.infer<typeof SessionUser>;

export const Session = z.object({ token: z.string(), user: SessionUser });
export type Session = z.infer<typeof Session>;
