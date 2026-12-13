import { z } from 'zod';
import { AppId, Role, Tier } from './common';

export const LoginBody = z.strictObject({
  email: z.string().email().max(255),
  password: z.string().min(1).max(200),
  app: AppId,
});
export type LoginBody = z.infer<typeof LoginBody>;

/** Fan app "Continue with Google / Apple" in the demo: signs straight into the demo fan account, no provider flow. */
export const DemoSocialBody = z.strictObject({ provider: z.enum(['google', 'apple']) });
export type DemoSocialBody = z.infer<typeof DemoSocialBody>;

/** Test account shown under the sign-in form of the internal apps, for the jury. Only while DEMO_CREDENTIALS=on. */
export const DemoCredentials = z.object({ email: z.string(), password: z.string() });
export type DemoCredentials = z.infer<typeof DemoCredentials>;

export const RegisterBody = z.strictObject({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().max(60).optional(),
  email: z.string().email().max(255),
  password: z.string().min(8).max(200).regex(/\d/, 'Password needs at least one number'),
  city: z.string().trim().min(1).max(60).optional(),
  followArtistIds: z.array(z.guid()).max(20).optional(),
});
export type RegisterBody = z.infer<typeof RegisterBody>;

export const UpdateMeBody = z.strictObject({
  firstName: z.string().trim().min(1).max(60).optional(),
  city: z.string().trim().min(1).max(60).optional(),
  pushOptIn: z.boolean().optional(),
});
export type UpdateMeBody = z.infer<typeof UpdateMeBody>;

export const SessionUser = z.object({
  id: z.guid(),
  email: z.string(),
  role: Role,
  displayName: z.string(),
  artistId: z.guid().nullable(),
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
