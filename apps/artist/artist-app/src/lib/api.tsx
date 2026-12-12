import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Text, View } from 'react-native';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { artistApi, createApiClient, footageApi, platformApi, qk, startSyncLoop, type ApiClient } from '@client';
import { API_URL } from '../config';
import { sessionStore } from '../session';
import { syncMap } from '@shared/sync-map';
import { colors, radius } from '../ui/tokens';
import { type } from '../ui/ui';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: true } },
});

type AuthValue = {
  ready: boolean;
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

export function Providers({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

  useEffect(() => {
    void sessionStore.get().then((saved) => {
      setToken(saved);
      setReady(true);
    });
  }, []);

  const client = useMemo(() => createApiClient({
    baseUrl: API_URL,
    getToken: () => tokenRef.current,
    onAuthError: () => {
      void sessionStore.set(null);
      setToken(null);
      queryClient.clear();
    },
  }), []);

  const apis = useMemo(() => ({ artist: artistApi(client), platform: platformApi(client) }), [client]);

  const auth = useMemo<AuthValue>(() => ({
    ready,
    token,
    signIn: async (email, password) => {
      const session = await apis.platform.login({ email, password, app: 'artist' });
      queryClient.clear();
      await sessionStore.set(session.token);
      setToken(session.token);
    },
    acceptInvite: async (code, password) => {
      const session = await apis.artist.acceptInvite(code, { password });
      queryClient.clear();
      await sessionStore.set(session.token);
      setToken(session.token);
    },
    signOut: () => {
      void sessionStore.set(null);
      setToken(null);
      queryClient.clear();
    },
  }), [ready, token, apis]);

  const show = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast((current) => (current === message ? null : current)), 4000);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiCtx.Provider value={client}>
        <AuthCtx.Provider value={auth}>
          <ToastCtx.Provider value={show}>
            {children}
            <SyncBridge />
            {toast ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 88, alignItems: 'center' }}>
                <View style={{ backgroundColor: colors.surface, borderColor: colors.accent, borderWidth: 1, borderRadius: radius.control, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 420 }}>
                  <Text style={type.small}>{toast}</Text>
                </View>
              </View>
            ) : null}
          </ToastCtx.Provider>
        </AuthCtx.Provider>
      </ApiCtx.Provider>
    </QueryClientProvider>
  );
}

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
        if (event.type === 'event.created') toast('New show in your calendar.');
        if (event.type === 'demo.reset') {
          void qc.invalidateQueries({ queryKey: qk.artist.all });
          void qc.invalidateQueries({ queryKey: qk.footage.all });
        }
      },
      isActive: () => AppState.currentState === 'active',
    });
  }, [token, api, qc, toast]);
  return null;
}
