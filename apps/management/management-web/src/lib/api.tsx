import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { createApiClient, footageApi, managementApi, platformApi, qk, startSyncLoop, type ApiClient } from '@client';
import { syncMap, TOAST_ON_EVENT } from '@shared/sync-map';
import { API_URL } from '../config';
import { sessionStore } from '../session';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000, refetchOnWindowFocus: true } },
});

type AuthValue = { token: string | null; signIn: (email: string, password: string) => Promise<void>; signOut: () => void };

const AuthCtx = createContext<AuthValue | null>(null);
const ApiCtx = createContext<ApiClient | null>(null);
const ToastCtx = createContext<(message: string) => void>(() => {});

export function useAuth(): AuthValue {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('Auth missing');
  return v;
}

/** Every call the site makes. Screens never build URLs. */
export function useApi() {
  const client = useContext(ApiCtx);
  if (!client) throw new Error('API missing');
  return useMemo(() => ({ m: managementApi(client), platform: platformApi(client), footage: footageApi(client) }), [client]);
}

export function useToast(): (message: string) => void {
  return useContext(ToastCtx);
}

export function useMe() {
  const { token } = useAuth();
  const api = useApi();
  return useQuery({ queryKey: qk.platform.me, queryFn: () => api.platform.me(), enabled: !!token, staleTime: 60_000 });
}

export function Providers({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => sessionStore.get());
  const [toast, setToast] = useState<string | null>(null);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const client = useMemo(() => createApiClient({
    baseUrl: API_URL,
    getToken: () => tokenRef.current,
    onAuthError: () => {
      sessionStore.set(null);
      setToken(null);
      queryClient.clear();
    },
  }), []);

  const auth = useMemo<AuthValue>(() => {
    const platform = platformApi(client);
    return {
      token,
      signIn: async (email, password) => {
        const s = await platform.login({ email, password, app: 'management' });
        queryClient.clear();
        sessionStore.set(s.token);
        tokenRef.current = s.token;
        setToken(s.token);
      },
      signOut: () => {
        sessionStore.set(null);
        setToken(null);
        queryClient.clear();
      },
    };
  }, [token, client]);

  const show = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 4000);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiCtx.Provider value={client}>
        <AuthCtx.Provider value={auth}>
          <ToastCtx.Provider value={show}>
            {children}
            <SyncBridge />
            {toast ? <div className="toast" role="status">{toast}</div> : null}
          </ToastCtx.Provider>
        </AuthCtx.Provider>
      </ApiCtx.Provider>
    </QueryClientProvider>
  );
}

/** One sync loop for the whole site (FLOWS §0): GET /api/sync every 3 s while signed in and visible. */
function SyncBridge() {
  const { token } = useAuth();
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  useEffect(() => {
    if (!token) return undefined;
    return startSyncLoop({
      fetchSync: (since) => api.platform.sync(since),
      syncMap,
      invalidate: (key) => { void qc.invalidateQueries({ queryKey: [...key] }); },
      onEvent: (event) => {
        const message = TOAST_ON_EVENT[event.type]?.(event.payload);
        if (message) toast(message);
      },
      isActive: () => document.visibilityState !== 'hidden',
    });
  }, [token, api, qc, toast]);
  return null;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
