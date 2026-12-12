import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { QueryClient, QueryClientProvider, focusManager, useQuery, useQueryClient } from '@tanstack/react-query';
import { createApiClient, managementApi, platformApi, qk, startSyncLoop, type ApiClient } from '@client';
import { syncMap, TOAST_ON_EVENT } from '@shared/sync-map';
import { API_URL } from '../config';
import { sessionStore } from '../session';
import { colors, radius } from '../ui/tokens';
import { T } from '../ui/ui';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000 } } });
// Refetch when the app comes back to the foreground.
focusManager.setEventListener((handle) => {
  const sub = AppState.addEventListener('change', (s) => handle(s === 'active'));
  return () => sub.remove();
});

type AuthValue = { ready: boolean; token: string | null; signIn: (email: string, password: string) => Promise<void>; signOut: () => void };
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
  return useMemo(() => ({ m: managementApi(client), platform: platformApi(client) }), [client]);
}
export const useToast = () => useContext(ToastCtx);
export function useMe() {
  const { token } = useAuth();
  const api = useApi();
  return useQuery({ queryKey: qk.platform.me, queryFn: () => api.platform.me(), enabled: !!token, staleTime: 60_000 });
}

export function Providers({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  useEffect(() => { void sessionStore.get().then((t) => { setToken(t); setReady(true); }); }, []);
  const client = useMemo(() => createApiClient({
    baseUrl: API_URL,
    getToken: () => tokenRef.current,
    onAuthError: () => { void sessionStore.set(null); setToken(null); queryClient.clear(); },
  }), []);
  const auth = useMemo<AuthValue>(() => ({
    ready, token,
    signIn: async (email, password) => {
      const s = await platformApi(client).login({ email, password, app: 'management' });
      queryClient.clear();
      await sessionStore.set(s.token);
      setToken(s.token);
    },
    signOut: () => { void sessionStore.set(null); setToken(null); queryClient.clear(); },
  }), [ready, token, client]);
  const show = useCallback((m: string) => {
    setToast(m);
    setTimeout(() => setToast((c) => (c === m ? null : c)), 4000);
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <ApiCtx.Provider value={client}>
        <AuthCtx.Provider value={auth}>
          <ToastCtx.Provider value={show}>
            {children}
            <SyncBridge />
            {toast ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 96, alignItems: 'center' }}>
                <View style={{ backgroundColor: colors.surface, borderColor: colors.accent, borderWidth: 1, borderRadius: radius.control, paddingHorizontal: 16, paddingVertical: 12 }}><T v="small">{toast}</T></View>
              </View>
            ) : null}
          </ToastCtx.Provider>
        </AuthCtx.Provider>
      </ApiCtx.Provider>
    </QueryClientProvider>
  );
}

/** One sync loop (FLOWS §0): GET /api/sync every 3 s while signed in and in the foreground. */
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
      onEvent: (e) => { const m = TOAST_ON_EVENT[e.type]?.(e.payload); if (m) toast(m); },
      isActive: () => AppState.currentState === 'active',
    });
  }, [token, api, qc, toast]);
  return null;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
