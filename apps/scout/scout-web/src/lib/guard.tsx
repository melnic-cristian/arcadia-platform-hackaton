import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { errorText } from '@shared/copy';
import { useAuth, useMe } from './api';
import { ScreenState } from '../ui/ui';

/** No session → sign in; signed in → the app. */
export function Gate({ area, children }: { area: 'public' | 'app'; children: ReactNode }) {
  const { token } = useAuth();
  const me = useMe();
  const location = useLocation();

  if (!token) return area === 'public' ? <>{children}</> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!me.data) {
    if (me.isError) {
      return <div className="narrow"><ScreenState error={errorText(me.error)} onRetry={() => { void me.refetch(); }}>{null}</ScreenState></div>;
    }
    return <div className="narrow"><ScreenState loading>{null}</ScreenState></div>;
  }
  if (area === 'public') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/login' ? from : '/'} replace />;
  }
  return <>{children}</>;
}
