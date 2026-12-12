import { API_URL_DEFAULT } from '@shared/sync-map';

export const API_URL = import.meta.env.VITE_API_URL || API_URL_DEFAULT;
/** The Talent scout web app (sidebar link, "View scout profile"). */
export const SCOUT_URL = import.meta.env.VITE_SCOUT_URL || '';
