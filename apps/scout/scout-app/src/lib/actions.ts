import { useMutation, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText } from '@shared/copy';
import { useApi, useToast } from './api';

/** A Scout write: runs the call, then refetches every Scout query (the sync loop does the same on other devices). */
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

const COMPARE_MAX = 4;
let compareIds: string[] = [];

/** The artists picked for Compare, kept while the app is open. */
export const compareStore = {
  get: (): string[] => compareIds,
  set: (ids: string[]): void => { compareIds = [...new Set(ids)].slice(0, COMPARE_MAX); },
  add: (id: string): string[] => {
    compareIds = [...compareIds.filter((x) => x !== id), id].slice(-COMPARE_MAX);
    return compareIds;
  },
  max: COMPARE_MAX,
};
