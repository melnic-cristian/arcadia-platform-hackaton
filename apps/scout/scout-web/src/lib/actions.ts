import { useMutation, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText } from '@shared/copy';
import { useApi, useToast } from './api';

/** A Scout write: runs the call, then refetches every Scout query (the sync loop does the same for other tabs). */
export function useScoutAction<A, R>(run: (api: ReturnType<typeof useApi>, args: A) => Promise<R>, done?: (result: R, args: A) => void) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (args: A) => run(api, args),
    onSuccess: (result, args) => {
      void qc.invalidateQueries({ queryKey: qk.scout.all });
      done?.(result, args);
    },
    onError: (e) => toast(errorText(e)),
  });
}

export function useWatchToggle() {
  return useScoutAction((api, row: { id: string; watching: boolean }) => (row.watching ? api.scout.unwatch(row.id) : api.scout.watch(row.id)));
}
