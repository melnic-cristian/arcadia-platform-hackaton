import * as Keychain from 'react-native-keychain';

const SERVICE = 'ro.callantis.arcadia.artist.session';

export const sessionStore = {
  async get(): Promise<string | null> {
    try {
      const saved = await Keychain.getGenericPassword({ service: SERVICE });
      return saved ? saved.password : null;
    } catch {
      return null;
    }
  },
  async set(token: string | null): Promise<void> {
    try {
      if (token) await Keychain.setGenericPassword('artist', token, { service: SERVICE });
      else await Keychain.resetGenericPassword({ service: SERVICE });
    } catch {
      // Keychain unavailable (simulator without entitlements): the session lasts until the app closes.
    }
  },
};
