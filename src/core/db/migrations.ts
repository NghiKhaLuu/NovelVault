import { SQLiteDatabase } from 'expo-sqlite';
import { CURRENT_SCHEMA_VERSION, CREATE_TABLES_SQL } from './schema';
import { createLocalDbSnapshot } from './backupLocal';

async function getCurrentVersion(db: SQLiteDatabase): Promise<number> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const row = await db.getFirstAsync<{ version: number }>(
    'SELECT MAX(version) as version FROM schema_migrations'
  );
  return row?.version ?? 0;
}

async function setVersion(db: SQLiteDatabase, version: number): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime(?))',
    [version, new Date().toISOString()]
  );
}

/** Kiểm tra cột đã tồn tại chưa (tránh lỗi khi chạy lại) */
async function columnExists(
  db: SQLiteDatabase,
  table: string,
  column: string
): Promise<boolean> {
  const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return rows.some((r) => r.name === column);
}

async function addColumnIfMissing(
  db: SQLiteDatabase,
  table: string,
  column: string,
  definition: string
): Promise<void> {
  const exists = await columnExists(db, table, column);
  if (!exists) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`[migration] Added column ${table}.${column}`);
  }
}

/** v1 → v2: Thêm cột chi tiết nhân vật + tọa độ graph + avatar */
async function migrateToV2(db: SQLiteDatabase): Promise<void> {
  // Nhân vật – thông tin chi tiết
  await addColumnIfMissing(db, 'characters', 'gender', `TEXT DEFAULT 'unknown'`);
  await addColumnIfMissing(db, 'characters', 'age_text', `TEXT`);
  await addColumnIfMissing(db, 'characters', 'appearance', `TEXT`);
  await addColumnIfMissing(db, 'characters', 'personality', `TEXT`);
  await addColumnIfMissing(db, 'characters', 'motivation', `TEXT`);
  await addColumnIfMissing(db, 'characters', 'avatar_uri', `TEXT`);
  await addColumnIfMissing(db, 'characters', 'graph_x', `REAL`);
  await addColumnIfMissing(db, 'characters', 'graph_y', `REAL`);
  await addColumnIfMissing(db, 'characters', 'custom_fields_json', `TEXT`);

  // relationship_types – cho phép màu sắc sau này (trung tính)
  await addColumnIfMissing(db, 'relationship_types', 'color', `TEXT`);

  await setVersion(db, 2);
  console.log('[migration] Migrated to v2 successfully');
}

/**
 * Chạy migration an toàn.
 * @param userId dùng để tạo snapshot trước khi nâng schema
 */
export async function runMigrations(
  db: SQLiteDatabase,
  userId?: string
): Promise<void> {
  const current = await getCurrentVersion(db);

  if (current >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  // ★ Backup local trước khi đụng vào schema
  if (userId && current > 0) {
    await createLocalDbSnapshot(userId, current);
  }

  // Đảm bảo các bảng gốc tồn tại (với DB hoàn toàn mới)
  if (current < 1) {
    await db.execAsync(CREATE_TABLES_SQL);
    await setVersion(db, 1);
  }

  if (current < 2) {
    await migrateToV2(db);
  }

  // Sau này thêm:
  // if (current < 3) await migrateToV3(db);
}