/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_SCOUT_URL?: string;
  /** Development only, from .env.local. */
  readonly VITE_DEV_TOKEN?: string;
}
