import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi, useAuth } from './api';
import type { Nav } from '../nav';

/** No session → Login; signed in on Login → Discover. */
export function useEntry(area: 'public' | 'app') {
  const auth = useAuth();
  const api = useApi();
  const nav = useNavigation<Nav>();
  const me = useQuery({ queryKey: qk.platform.me, queryFn: () => api.platform.me(), enabled: auth.ready && !!auth.token });

  useEffect(() => {
    if (!auth.ready) return;
    if (!auth.token) {
      if (area !== 'public') nav.reset({ index: 0, routes: [{ name: 'Login' }] });
      return;
    }
    if (me.data && area === 'public') nav.reset({ index: 0, routes: [{ name: 'Discover' }] });
  }, [area, auth.ready, auth.token, me.data, nav]);

  return { auth, api, me };
}
