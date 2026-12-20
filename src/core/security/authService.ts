import * as Crypto from 'expo-crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { secureStorage } from './secureStorage';
import {
  upsertLocalAccount,
  getLocalAccountByEmail,
  getLocalAccountById,
  updateLastLogin,
  setAppLockEnabled,
} from '../db/metaDb';
import { openVault, closeVault, countActiveStories } from '../db/vaultManager';
import { LocalSession } from '../../shared/types';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

let supabase: SupabaseClient | null = null;
const supabaseMemoryStorage = new Map<string, string>();

// Helper lưu hash offline theo từng userId (nếu secureStorage đã có hàm riêng thì thay vào đây)
async function saveOfflinePasswordHash(userId: string, email: string, storedHash: string): Promise<void> {
  const currentRaw = await secureStorage.getSession();
  let map: Record<string, { email: string; passwordHash: string }> = {};
  if (currentRaw) {
    try {
      const parsed = JSON.parse(currentRaw);
      if (parsed && typeof parsed === 'object' && parsed.offlineCreds) {
        map = parsed.offlineCreds;
      }
    } catch {
      map = {};
    }
  }
  map[userId] = { email, passwordHash: storedHash };

  const activeSessionRaw = await secureStorage.getSession();
  let activeSession: Record<string, unknown> = {};
  if (activeSessionRaw) {
    try {
      const parsed = JSON.parse(activeSessionRaw);
      if (parsed && typeof parsed === 'object') {
        activeSession = parsed;
      }
    } catch {
      activeSession = {};
    }
  }

  await secureStorage.saveSession(
    JSON.stringify({
      ...activeSession,
      offlineCreds: map,
    })
  );
}

async function getOfflinePasswordHash(userId: string): Promise<{ email: string; passwordHash: string } | null> {
  const raw = await secureStorage.getSession();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const cred = parsed?.offlineCreds?.[userId];
    if (cred?.email && cred?.passwordHash) return cred;
  } catch {
    return null;
  }
  return null;
}

function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!supabase) {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: {
          getItem: async (key) => supabaseMemoryStorage.get(key) ?? null,
          setItem: async (key, value) => {
            supabaseMemoryStorage.set(key, value);
          },
          removeItem: async (key) => {
            supabaseMemoryStorage.delete(key);
          },
        },
        autoRefreshToken: true,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }
  return supabase;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, password + salt);
}

async function generateSalt(): Promise<string> {
  const random = await Crypto.getRandomBytesAsync(16);
  return Array.from(random)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface RegisterParams {
  email: string;
  password: string;
  displayName: string;
}

export interface LoginParams {
  email: string;
  password: string;
}

export interface AuthResult {
  success: boolean;
  session?: LocalSession;
  error?: string;
  isNewUser?: boolean;
}

export async function register(params: RegisterParams): Promise<AuthResult> {
  const { email, password, displayName } = params;
  const normalizedEmail = email.toLowerCase().trim();

  if (!normalizedEmail || !password || password.length < 6) {
    return { success: false, error: 'Email hoặc mật khẩu không hợp lệ (tối thiểu 6 ký tự).' };
  }

  const existing = await getLocalAccountByEmail(normalizedEmail);
  if (existing) {
    return { success: false, error: 'Email đã được sử dụng trên thiết bị này.' };
  }

  const client = getSupabase();
  let userId = Crypto.randomUUID();
  let accessToken: string | null = null;
  let isOfflineAccount = true;

  if (client) {
    try {
      const { data, error } = await client.auth.signUp({
        email: normalizedEmail,
        password,
        options: { data: { display_name: displayName } },
      });

      if (error) {
        if (error.message.toLowerCase().includes('already')) {
          return { success: false, error: 'Email đã được đăng ký trên hệ thống.' };
        }
        console.warn('Supabase signUp error, fallback offline:', error.message);
      } else if (data.user) {
        userId = data.user.id;
        accessToken = data.session?.access_token ?? null;
        isOfflineAccount = false;

        if (data.session) {
          await secureStorage.saveTokens(data.session.access_token, data.session.refresh_token);
        }
      }
    } catch (e) {
      console.warn('Supabase unavailable, using offline account', e);
    }
  }

  const salt = await generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const storedHash = `${salt}:${passwordHash}`;

  await upsertLocalAccount({
    user_id: userId,
    email: normalizedEmail,
    display_name: displayName,
    db_file_name: `vault_${userId}.db`,
    app_lock_enabled: 0,
    pin_hash: null,
  });

  await saveOfflinePasswordHash(userId, normalizedEmail, storedHash);

  const currentRaw = await secureStorage.getSession();
  let offlineCreds = {};
  if (currentRaw) {
    try {
      offlineCreds = JSON.parse(currentRaw)?.offlineCreds ?? {};
    } catch {
      offlineCreds = {};
    }
  }

  await secureStorage.saveSession(
    JSON.stringify({
      userId,
      email: normalizedEmail,
      displayName,
      isOfflineAccount,
      offlineCreds,
    })
  );

  await secureStorage.saveLastUserId(userId);
  await openVault(userId);

  return {
    success: true,
    session: { userId, email: normalizedEmail, displayName, accessToken, isOfflineAccount },
    isNewUser: true,
  };
}

export async function login(params: LoginParams): Promise<AuthResult> {
  const { email, password } = params;
  const normalizedEmail = email.toLowerCase().trim();

  if (!normalizedEmail || !password) {
    return { success: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
  }

  const client = getSupabase();
  let userId: string | null = null;
  let displayName = '';
  let accessToken: string | null = null;
  let isOfflineAccount = true;

  if (client) {
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (!error && data.user && data.session) {
        userId = data.user.id;
        displayName =
          data.user.user_metadata?.display_name ||
          data.user.email?.split('@')[0] ||
          'Tác giả';
        accessToken = data.session.access_token;
        isOfflineAccount = false;

        await secureStorage.saveTokens(data.session.access_token, data.session.refresh_token);
        await upsertLocalAccount({
          user_id: userId,
          email: normalizedEmail,
          display_name: displayName,
          db_file_name: `vault_${userId}.db`,
        });
      }
    } catch (e) {
      console.warn('Supabase login failed, trying offline', e);
    }
  }

  if (!userId) {
    const localAccount = await getLocalAccountByEmail(normalizedEmail);
    if (!localAccount) {
      return { success: false, error: 'Tài khoản không tồn tại trên thiết bị này.' };
    }

    const cred = await getOfflinePasswordHash(localAccount.user_id);
    if (!cred) {
      return { success: false, error: 'Không tìm thấy thông tin đăng nhập offline. Vui lòng đăng ký lại.' };
    }

    if (cred.email !== normalizedEmail || !cred.passwordHash.includes(':')) {
      return { success: false, error: 'Thông tin đăng nhập offline không hợp lệ.' };
    }

    const [salt, storedHash] = cred.passwordHash.split(':');
    const inputHash = await hashPassword(password, salt);
    if (inputHash !== storedHash) {
      return { success: false, error: 'Mật khẩu không đúng.' };
    }

    userId = localAccount.user_id;
    displayName = localAccount.display_name;
    isOfflineAccount = true;
  }

  await updateLastLogin(userId);
  await secureStorage.saveLastUserId(userId);
  await openVault(userId);

  const currentRaw = await secureStorage.getSession();
  let offlineCreds = {};
  if (currentRaw) {
    try {
      offlineCreds = JSON.parse(currentRaw)?.offlineCreds ?? {};
    } catch {
      offlineCreds = {};
    }
  }

  await secureStorage.saveSession(
    JSON.stringify({
      userId,
      email: normalizedEmail,
      displayName,
      isOfflineAccount,
      offlineCreds,
    })
  );

  return {
    success: true,
    session: { userId, email: normalizedEmail, displayName, accessToken, isOfflineAccount },
    isNewUser: false,
  };
}

export async function logout(): Promise<void> {
  const client = getSupabase();
  if (client) {
    try {
      await client.auth.signOut();
    } catch (e) {
      console.warn('Supabase signOut error', e);
    }
  }
  await closeVault();
  // Lưu ý: nếu muốn giữ hash offline để đăng nhập lại khi mất mạng, đừng xóa offlineCreds ở logout()
}

export async function restoreSession(): Promise<LocalSession | null> {
  const lastUserId = await secureStorage.getLastUserId();
  if (!lastUserId) return null;

  const localAccount = await getLocalAccountById(lastUserId);
  if (!localAccount) return null;

  const raw = await secureStorage.getSession();
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (parsed.userId === lastUserId) {
      await openVault(lastUserId);
      return {
        userId: lastUserId,
        email: localAccount.email,
        displayName: localAccount.display_name,
        accessToken: null,
        isOfflineAccount: Boolean(parsed.isOfflineAccount ?? true),
      };
    }
  } catch {
    return null;
  }

  return null;
}

export async function isAppLockEnabled(userId: string): Promise<boolean> {
  const account = await getLocalAccountById(userId);
  return account?.app_lock_enabled === 1;
}

export async function enableAppLock(
  userId: string,
  pin: string,
  enableBiometric: boolean
): Promise<void> {
  const salt = await generateSalt();
  const hash = await hashPassword(pin, salt);
  const stored = `${salt}:${hash}`;

  await secureStorage.savePinHash(stored);
  await secureStorage.setBiometricEnabled(enableBiometric);
  await setAppLockEnabled(userId, true, stored);
}

export async function disableAppLock(userId: string): Promise<void> {
  await secureStorage.clearPinHash();
  await secureStorage.setBiometricEnabled(false);
  await setAppLockEnabled(userId, false, null);
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await secureStorage.getPinHash();
  if (!stored) return false;

  const [salt, hash] = stored.split(':');
  const inputHash = await hashPassword(pin, salt);
  return inputHash === hash;
}

export async function getActiveStoryCount(userId: string): Promise<number> {
  try {
    const db = await openVault(userId);
    return countActiveStories(db);
  } catch {
    return 0;
  }
}