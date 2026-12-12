/** Set at build time with VITE_API_URL; production otherwise. */
export const API_URL: string = import.meta.env.VITE_API_URL || 'https://api-production-66b96e10.up.railway.app/api';
export const PLATFORM = 'web' as const;
