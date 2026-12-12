const KEY = 'arcadia.management.token';

export const sessionStore = {
  get(): string | null {
    try {
      // Local development only: a token from .env.local (git-ignored), so nobody types a password in a test run.
      return window.localStorage.getItem(KEY) ?? (import.meta.env.DEV ? import.meta.env.VITE_DEV_TOKEN ?? null : null);
    } catch {
      return null;
    }
  },
  set(token: string | null): void {
    try {
      if (token) window.localStorage.setItem(KEY, token);
      else window.localStorage.removeItem(KEY);
    } catch {
      // Private mode: the session lasts until the tab closes.
    }
  },
};
