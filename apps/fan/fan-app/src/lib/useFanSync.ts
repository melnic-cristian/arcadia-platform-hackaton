import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { qk } from '@client/query-keys';
import { startSyncLoop } from '@client/sync';
import { api } from './api';
import { syncMap } from '@shared/sync-map';

/** Polls /api/sync every 3 s while signed in and the app is in front. Returns the unread inbox count. */
export function useFanSync(enabled: boolean): number {
  const qc = useQueryClient();
  const [unread, setUnread] = useState(0);
  const last = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = AppState.currentState !== 'background';
    const sub = AppState.addEventListener('change', (s) => {
      const wasActive = active;
      active = s === 'active';
      // Back in front: fans are not addressed by most events, so refetch what may have changed.
      if (active && !wasActive) for (const key of [qk.fan.home, ['fan', 'events'], qk.fan.inbox]) void qc.invalidateQueries({ queryKey: key });
    });
    const stop = startSyncLoop({
      fetchSync: (since) => api.sync(since),
      syncMap,
      invalidate: (queryKey) => void qc.invalidateQueries({ queryKey: [...queryKey] }),
      isActive: () => active,
      onBadges: (b) => {
        const n = b.inboxUnread ?? 0;
        if (last.current !== null && n !== last.current) {
          void qc.invalidateQueries({ queryKey: qk.fan.inbox });
          void qc.invalidateQueries({ queryKey: qk.fan.home });
        }
        last.current = n;
        setUnread(n);
      },
    });
    return () => {
      stop();
      sub.remove();
      last.current = null;
    };
  }, [enabled, qc]);

  return unread;
}
