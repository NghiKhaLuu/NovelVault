import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';
import { DEFAULT_RELATIONSHIP_TYPES } from './schema';
import * as Crypto from 'expo-crypto';

let currentVault: SQLite.SQLiteDatabase | null = null;
let currentUserId: string | null = null;

/**
 * Mở vault của user. Tự động chạy migration và seed relationship types mặc định nếu là lần đầu.
 */
export async function openVault(userId: string): Promise<SQLite.SQLiteDatabase> {
  if (currentVault && currentUserId === userId) {
    return currentVault;
  }

  // Đóng vault cũ nếu đang mở của user khác
  if (currentVault) {
    await closeVault();
  }

  const dbFileName = `vault_${userId}.db`;
  const db = await SQLite.openDatabaseAsync(dbFileName);

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  await runMigrations(db);

  // Seed default relationship types nếu chưa có
  const countResult = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM relationship_types'
  );

  if ((countResult?.count ?? 0) === 0) {
    // Chưa có story nào → seed sẽ được gọi khi tạo story đầu tiên
    // (xem seedDefaultRelationshipTypes bên dưới)
  }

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

/**
 * Seed các loại quan hệ mặc định cho một story mới
 */
export async function seedDefaultRelationshipTypes(
  db: SQLite.SQLiteDatabase,
  storyId: string
): Promise<void> {
  for (const rt of DEFAULT_RELATIONSHIP_TYPES) {
    const id = Crypto.randomUUID();
    await db.runAsync(
      `INSERT INTO relationship_types (id, story_id, label, inverse_label, is_default)
       VALUES (?, ?, ?, ?, 1)`,
      [id, storyId, rt.label, rt.inverse_label]
    );
  }
}

/**
 * Đếm số lượng story chưa bị xóa mềm
 */
export async function countActiveStories(db: SQLite.SQLiteDatabase): Promise<number> {
  const result = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM stories WHERE deleted_at IS NULL`
  );
  return result?.count ?? 0;
}

/**
 * Helper lấy danh sách story đang hoạt động
 */
export async function getActiveStories(db: SQLite.SQLiteDatabase) {
  return db.getAllAsync(
    `SELECT * FROM stories WHERE deleted_at IS NULL ORDER BY updated_at DESC`
  );
}