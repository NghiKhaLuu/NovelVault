import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';
import { generateId } from '../id';

let currentVault: SQLite.SQLiteDatabase | null = null;
let currentUserId: string | null = null;

/**
 * Mở vault của user. Tự động chạy migration an toàn.
 */
export async function openVault(userId: string): Promise<SQLite.SQLiteDatabase> {
  if (currentVault && currentUserId === userId) {
    return currentVault;
  }

  if (currentVault) {
    await closeVault();
  }

  const dbFileName = `vault_${userId}.db`;
  const db = await SQLite.openDatabaseAsync(dbFileName);

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  // Truyền userId để migration có thể tạo snapshot
  await runMigrations(db, userId);

  currentVault = db;
  currentUserId = userId;
  return db;
}

export async function closeVault(): Promise<void> {
  if (currentVault) {
    await currentVault.closeAsync();
    currentVault = null;
    currentUserId = null;
  }
}

export function getCurrentVault(): SQLite.SQLiteDatabase {
  if (!currentVault) {
    throw new Error('Vault chưa được mở. Hãy gọi openVault(userId) trước.');
  }
  return currentVault;
}

export function getCurrentUserId(): string | null {
  return currentUserId;
}

export async function countActiveStories(db: SQLite.SQLiteDatabase): Promise<number> {
  const result = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM stories WHERE deleted_at IS NULL`
  );
  return result?.count ?? 0;
}

export async function getActiveStories(db: SQLite.SQLiteDatabase) {
  return db.getAllAsync(
    `SELECT * FROM stories WHERE deleted_at IS NULL ORDER BY updated_at DESC`
  );
}

/**
 * Không còn tự động seed relationship types.
 * Trả về mảng rỗng – user tự thêm khi cần.
 */
export async function seedDefaultRelationshipTypes(
  _db: SQLite.SQLiteDatabase,
  _storyId: string
): Promise<void> {
  // Cố ý để trống – tuân thủ yêu cầu trung tính & do người dùng tự quản lý
  return;
}