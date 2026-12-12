import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, useMe, errorText } from './api';
import { ScreenState } from '../ui/ui';

/** FLOWS 1: no session → sign in; onboarding not finished → /welcome; finished → the app. */
export function Gate({ area, children }: { area: 'public' | 'onboarding' | 'app'; children: ReactNode }) {
  const { token } = useAuth();
  const me = useMe();
  const location = useLocation();

  if (!token) return area === 'public' ? <>{children}</> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!me.data) {
    if (me.isError) {
      return (
        <div className="narrow">
          <ScreenState error={errorText(me.error)} onRetry={() => { void me.refetch(); }}>{null}</ScreenState>
        </div>
      );
    }
    return <div className="narrow"><ScreenState loading>{null}</ScreenState></div>;
  }
  const done = me.data.onboarding.completed;
  if (!done && area !== 'onboarding') return <Navigate to="/welcome" replace />;
  if (done && area !== 'app') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/login' ? from : '/'} replace />;
  }
  return <>{children}</>;
}
