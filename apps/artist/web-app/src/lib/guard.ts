import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi, useAuth } from './api';
import type { Nav } from '../nav';

export function useEntry(area: 'public' | 'onboarding' | 'app') {
  const auth = useAuth();
  const api = useApi();
  const nav = useNavigation<Nav>();
  const me = useQuery({
    queryKey: qk.artist.me,
    queryFn: () => api.artist.me(),
    enabled: auth.ready && !!auth.token,
  });

  useEffect(() => {
    if (!auth.ready) return;
    if (!auth.token) {
      if (area !== 'public') nav.reset({ index: 0, routes: [{ name: 'Login' }] });
      return;
    }
    if (!me.data) return;
    const done = me.data.onboarding.completed;
    if (!done && area !== 'onboarding') nav.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
    if (done && area !== 'app') nav.reset({ index: 0, routes: [{ name: 'Home' }] });
  }, [area, auth.ready, auth.token, me.data, nav]);

  return { auth, api, me };
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
