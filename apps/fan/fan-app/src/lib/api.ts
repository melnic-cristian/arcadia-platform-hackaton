import AsyncStorage from '@react-native-async-storage/async-storage';
import { createApiClient } from '@client/http';
import { fanApi } from '@client/endpoints/fan';
import { footageApi } from '@client/endpoints/footage';
import { platformApi } from '@client/endpoints/platform';
import { API_URL } from '../config';

const TOKEN_KEY = 'arcadia-fan.token';
let token: string | null = null;
let onSignedOut: (() => void) | null = null;

export const tokenStore = {
  async load(): Promise<string | null> {
    token = await AsyncStorage.getItem(TOKEN_KEY);
    return token;
  },
  async set(value: string | null): Promise<void> {
    token = value;
    if (value) await AsyncStorage.setItem(TOKEN_KEY, value);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  },
  get: () => token,
  onSignedOut(fn: () => void) {
    onSignedOut = fn;
  },
};

const client = createApiClient({
  baseUrl: API_URL,
  getToken: () => token,
  onAuthError: () => {
    if (token) onSignedOut?.();
  },
});

/** Every call the app makes. Screens never build URLs. */
export const api = { ...platformApi(client), fan: fanApi(client), footage: footageApi(client) };
