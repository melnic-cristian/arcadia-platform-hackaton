import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { errorText, useAuth, useMe } from './api';
import { ScreenState } from '../ui/ui';

/** No session → /login; a session → the app. Only managers can sign in (the API checks the role). */
export function Gate({ area, children }: { area: 'public' | 'app'; children: ReactNode }) {
  const { token } = useAuth();
  const me = useMe();
  const location = useLocation();
  if (!token) return area === 'public' ? <>{children}</> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (area === 'public') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && !from.startsWith('/login') ? from : '/'} replace />;
  }
  if (!me.data) {
    return (
      <div className="narrow">
        {me.isError ? <ScreenState error={errorText(me.error)} onRetry={() => { void me.refetch(); }}>{null}</ScreenState> : <ScreenState loading>{null}</ScreenState>}
      </div>
    );
  }
  return <>{children}</>;
}
