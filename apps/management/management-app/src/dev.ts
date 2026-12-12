/**
 * Debug builds only: point the app at a local API (e.g. 'http://10.0.2.2:3001/api' from the Android emulator).
 * Keep null in commits; Release builds always use the production API.
 */
export const DEV_API_URL: string | null = null;
