import Config from 'react-native-config';

/** Production unless .env sets API_URL (see .env.example). */
export const API_URL: string = Config.API_URL || 'https://api-production-66b96e10.up.railway.app/api';
export const PLATFORM = 'native' as const;
