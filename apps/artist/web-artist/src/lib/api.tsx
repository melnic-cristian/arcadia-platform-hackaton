import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { artistApi, createApiClient, footageApi, platformApi, qk, startSyncLoop, type ApiClient } from '@client';
import { syncMap, TOAST_ON_EVENT } from '@shared/sync-map';
import { API_URL } from '../config';
import { sessionStore } from '../session';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: true } },
});

type AuthValue = {
  token: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  acceptInvite: (code: string, password: string) => Promise<void>;
  signOut: () => void;
};

const AuthCtx = createContext<AuthValue | null>(null);
const ApiCtx = createContext<ApiClient | null>(null);
const ToastCtx = createContext<(message: string) => void>(() => {});

export function useAuth(): AuthValue {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('Auth missing');
  return v;
}

export function useApi() {
  const client = useContext(ApiCtx);
  if (!client) throw new Error('API missing');
  return useMemo(() => ({
    artist: artistApi(client),
    footage: footageApi(client),
    platform: platformApi(client),
  }), [client]);
}

export function useToast(): (message: string) => void {
  return useContext(ToastCtx);
}

export function useMe() {
  const { token } = useAuth();
  const api = useApi();
  return useQuery({ queryKey: qk.artist.me, queryFn: () => api.artist.me(), enabled: !!token });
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
    const artist = artistApi(client);
    const keep = (next: string) => {
      queryClient.clear();
      sessionStore.set(next);
      tokenRef.current = next;
      setToken(next);
    };
    return {
      token,
      signIn: async (email, password) => keep((await platform.login({ email, password, app: 'artist' })).token),
      acceptInvite: async (code, password) => keep((await artist.acceptInvite(code, { password })).token),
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
        const message = TOAST_ON_EVENT[event.type];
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
