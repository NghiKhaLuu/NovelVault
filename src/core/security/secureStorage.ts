import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEYS = {
  SESSION: 'novelvault_session',
  ACCESS_TOKEN: 'novelvault_access_token',
  REFRESH_TOKEN: 'novelvault_refresh_token',
  PIN_HASH: 'novelvault_pin_hash',
  BIOMETRIC_ENABLED: 'novelvault_biometric_enabled',
  LAST_USER_ID: 'novelvault_last_user_id',
} as const;

async function setItem(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (e) {
    console.warn('SecureStore setItem error:', e);
  }
}

async function getItem(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch (e) {
    console.warn('SecureStore getItem error:', e);
    return null;
  }
}

async function deleteItem(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch (e) {
    console.warn('SecureStore deleteItem error:', e);
  }
}

export const secureStorage = {
  async saveSession(sessionJson: string): Promise<void> {
    await setItem(KEYS.SESSION, sessionJson);
  },

  async getSession(): Promise<string | null> {
    return getItem(KEYS.SESSION);
  },

  async clearSession(): Promise<void> {
    await deleteItem(KEYS.SESSION);
    await deleteItem(KEYS.ACCESS_TOKEN);
    await deleteItem(KEYS.REFRESH_TOKEN);
  },

  async saveTokens(accessToken: string, refreshToken?: string | null): Promise<void> {
    await setItem(KEYS.ACCESS_TOKEN, accessToken);
    if (refreshToken) {
      await setItem(KEYS.REFRESH_TOKEN, refreshToken);
    }
  },

  async getAccessToken(): Promise<string | null> {
    return getItem(KEYS.ACCESS_TOKEN);
  },

  async getRefreshToken(): Promise<string | null> {
    return getItem(KEYS.REFRESH_TOKEN);
  },

  async savePinHash(hash: string): Promise<void> {
    await setItem(KEYS.PIN_HASH, hash);
  },

  async getPinHash(): Promise<string | null> {
    return getItem(KEYS.PIN_HASH);
  },

  async clearPinHash(): Promise<void> {
    await deleteItem(KEYS.PIN_HASH);
  },

  async setBiometricEnabled(enabled: boolean): Promise<void> {
    await setItem(KEYS.BIOMETRIC_ENABLED, enabled ? '1' : '0');
  },

  async isBiometricEnabled(): Promise<boolean> {
    const val = await getItem(KEYS.BIOMETRIC_ENABLED);
    return val === '1';
  },

  async saveLastUserId(userId: string): Promise<void> {
    await setItem(KEYS.LAST_USER_ID, userId);
  },

  async getLastUserId(): Promise<string | null> {
    return getItem(KEYS.LAST_USER_ID);
  },

  async clearAll(): Promise<void> {
    await Promise.all(Object.values(KEYS).map((k) => deleteItem(k)));
  },
};