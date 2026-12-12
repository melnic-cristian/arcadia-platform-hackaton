import type { AuthUser, RoleName } from '../core/auth';
import type { Q } from '../core/db';

// ---- Demo reset hooks (BUILD-PLAN §6): each domain registers one from its module file.
export interface ResetHook {
  name: string;
  /** Lower runs first. Dependents (fan orders) before owners (campaigns). */
  order: number;
  run(q: Q): Promise<void>;
}
const resetHooks: ResetHook[] = [];
export function registerResetHook(hook: ResetHook): void {
  if (!resetHooks.some((h) => h.name === hook.name)) resetHooks.push(hook);
}
export function getResetHooks(): ResetHook[] {
  return [...resetHooks].sort((a, b) => a.order - b.order);
}

// ---- Sync badges: each domain registers the counters it owns.
export type BadgeKey = 'inboxUnread' | 'newFootage' | 'spikesToday' | 'onboardingPending';
interface BadgeProvider {
  role: RoleName;
  key: BadgeKey;
  count(user: AuthUser): Promise<number>;
}
const badgeProviders: BadgeProvider[] = [];
export function registerBadge(role: RoleName, key: BadgeKey, count: (user: AuthUser) => Promise<number>): void {
  if (!badgeProviders.some((b) => b.role === role && b.key === key)) badgeProviders.push({ role, key, count });
}
export async function badgesFor(user: AuthUser): Promise<Partial<Record<BadgeKey, number>>> {
  const out: Partial<Record<BadgeKey, number>> = {};
  await Promise.all(
    badgeProviders
      .filter((b) => b.role === user.role)
      .map(async (b) => {
        try {
          out[b.key] = await b.count(user);
        } catch {
          out[b.key] = 0;
        }
      }),
  );
  return out;
}
