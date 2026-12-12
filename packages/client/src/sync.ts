import type { Badges, DomainEvent, Sync } from '../../contracts/src/sync';

/** event type (or "prefix.*") → query keys to invalidate. Each app owns one in src/lib/sync-map.ts. */
export type SyncMap = Record<string, readonly (readonly unknown[])[]>;

export interface SyncLoopOptions {
  fetchSync: (since: number) => Promise<Sync>;
  syncMap: SyncMap;
  /** Usually (key) => queryClient.invalidateQueries({ queryKey: key }). */
  invalidate: (queryKey: readonly unknown[]) => void;
  onBadges?: (badges: Badges) => void;
  onEvent?: (event: DomainEvent) => void;
  /** Return false while the app is in the background: the loop then skips the poll. */
  isActive?: () => boolean;
  intervalMs?: number;
}

export function keysFor(map: SyncMap, type: string): readonly (readonly unknown[])[] {
  const prefix = type.split('.')[0] + '.*';
  return [...(map[type] ?? []), ...(map[prefix] ?? []), ...(map['*'] ?? [])];
}

/** Polls /api/sync and invalidates the mapped queries. Returns a stop function. */
export function startSyncLoop(opts: SyncLoopOptions): () => void {
  const interval = opts.intervalMs ?? 3000;
  let cursor: number | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function tick(): Promise<void> {
    if (stopped) return;
    let again = false;
    if (opts.isActive?.() !== false) {
      try {
        // The first call only takes the cursor: nothing from before the app opened is replayed.
        const res = await opts.fetchSync(cursor ?? 0);
        opts.onBadges?.(res.badges);
        if (cursor !== null && res.events.length) {
          const seen = new Set<string>();
          for (const ev of res.events) {
            for (const key of keysFor(opts.syncMap, ev.type)) {
              const id = JSON.stringify(key);
              if (!seen.has(id)) {
                seen.add(id);
                opts.invalidate(key);
              }
            }
            opts.onEvent?.(ev);
          }
        }
        cursor = res.cursor;
        again = res.more;
      } catch {
        // Network errors are swallowed: the next tick tries again.
      }
    }
    if (!stopped) timer = setTimeout(tick, again ? 0 : interval);
  }

  void tick();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
