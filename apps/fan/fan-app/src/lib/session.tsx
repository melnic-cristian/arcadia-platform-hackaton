import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { RegisterBody, SessionUser } from '@contracts/auth';
import { api, tokenStore } from './api';

interface SessionState {
  ready: boolean;
  user: SessionUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  /** Demo: Google / Apple sign straight into the demo fan account. */
  signInDemo: (provider: 'google' | 'apple') => Promise<void>;
  register: (body: RegisterBody) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (u: SessionUser) => void;
  /** True right after sign-up: the app shows the follow-artists and photo steps first. */
  onboarding: boolean;
  finishOnboarding: () => void;
}

const Ctx = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [onboarding, setOnboarding] = useState(false);

  const signOut = useCallback(async () => {
    await tokenStore.set(null);
    setUser(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    tokenStore.onSignedOut(() => void signOut());
    (async () => {
      const t = await tokenStore.load();
      if (t) {
        try {
          setUser(await api.me());
        } catch {
          await tokenStore.set(null);
        }
      }
      setReady(true);
    })();
  }, [signOut]);

  const value = useMemo<SessionState>(() => ({
    ready, user, signOut, setUser, onboarding,
    finishOnboarding: () => setOnboarding(false),
    async signIn(email, password) {
      const s = await api.login({ email: email.trim(), password, app: 'fan' });
      await tokenStore.set(s.token);
      setUser(s.user);
    },
    async signInDemo(provider) {
      const s = await api.demoSocialLogin(provider);
      await tokenStore.set(s.token);
      setUser(s.user);
    },
    async register(body) {
      const s = await api.register(body);
      await tokenStore.set(s.token);
      setOnboarding(true);
      setUser(s.user);
    },
    async refreshUser() {
      setUser(await api.me());
    },
  }), [ready, user, signOut, onboarding]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
