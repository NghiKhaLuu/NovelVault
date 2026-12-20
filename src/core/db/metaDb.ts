import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

const META_DB_NAME = 'app_meta.db';

let metaDb: SQLite.SQLiteDatabase | null = null;

export interface LocalAccount {
  user_id: string;
  email: string;
  display_name: string;
  db_file_name: string; // vault_{user_id}.db
  app_lock_enabled: number; // 0 | 1
  pin_hash: string | null;
  last_login_at: string;
  created_at: string;
}

/**
 * Mở (hoặc tạo) database meta chứa cả app
 */
export async function openMetaDb(): Promise<SQLite.SQLiteDatabase> {
  if (metaDb) return metaDb;

  metaDb = await SQLite.openDatabaseAsync(META_DB_NAME);

  await metaDb.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS local_accounts (
      user_id TEXT PRIMARY KEY NOT NULL,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      db_file_name TEXT NOT NULL,
      app_lock_enabled INTEGER NOT NULL DEFAULT 0,
      pin_hash TEXT,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_local_accounts_email ON local_accounts(email);
  `);

  return metaDb;
}

export async function closeMetaDb(): Promise<void> {
  if (metaDb) {
    await metaDb.closeAsync();
    metaDb = null;
  }
}

export async function getLocalAccountByEmail(email: string): Promise<LocalAccount | null> {
  const db = await openMetaDb();
  return db.getFirstAsync<LocalAccount>(
    'SELECT * FROM local_accounts WHERE email = ?',
    [email.toLowerCase().trim()]
  );
}

export async function getLocalAccountById(userId: string): Promise<LocalAccount | null> {
  const db = await openMetaDb();
  return db.getFirstAsync<LocalAccount>(
    'SELECT * FROM local_accounts WHERE user_id = ?',
    [userId]
  );
}

export async function upsertLocalAccount(account: {
  user_id: string;
  email: string;
  display_name: string;
  db_file_name: string;
  app_lock_enabled?: number;
  pin_hash?: string | null;
}): Promise<void> {
  const db = await openMetaDb();
  await db.runAsync(
    `INSERT INTO local_accounts (user_id, email, display_name, db_file_name, app_lock_enabled, pin_hash, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       email = excluded.email,
       display_name = excluded.display_name,
       db_file_name = excluded.db_file_name,
       app_lock_enabled = COALESCE(excluded.app_lock_enabled, local_accounts.app_lock_enabled),
       pin_hash = COALESCE(excluded.pin_hash, local_accounts.pin_hash),
       last_login_at = datetime('now')`,
    [
      account.user_id,
      account.email.toLowerCase().trim(),
      account.display_name,
      account.db_file_name,
      account.app_lock_enabled ?? 0,
      account.pin_hash ?? null,
    ]
  );
}

export async function updateLastLogin(userId: string): Promise<void> {
  const db = await openMetaDb();
  await db.runAsync(
    'UPDATE local_accounts SET last_login_at = datetime("now") WHERE user_id = ?',
    [userId]
  );
}

export async function setAppLockEnabled(userId: string, enabled: boolean, pinHash?: string | null): Promise<void> {
  const db = await openMetaDb();
  await db.runAsync(
    'UPDATE local_accounts SET app_lock_enabled = ?, pin_hash = COALESCE(?, pin_hash) WHERE user_id = ?',
    [enabled ? 1 : 0, pinHash ?? null, userId]
  );
}

export async function listLocalAccounts(): Promise<LocalAccount[]> {
  const db = await openMetaDb();
  return db.getAllAsync<LocalAccount>(
    'SELECT * FROM local_accounts ORDER BY last_login_at DESC'
  );
}