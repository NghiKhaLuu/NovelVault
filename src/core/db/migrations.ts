import { SQLiteDatabase } from 'expo-sqlite';
import { CURRENT_SCHEMA_VERSION, CREATE_TABLES_SQL } from './schema';

/**
 * Chạy migration an toàn. Hỗ trợ nâng cấp tuần tự v1 → v2 → v3...
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  // Đảm bảo bảng schema_migrations tồn tại
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const result = await db.getFirstAsync<{ version: number }>(
    'SELECT MAX(version) as version FROM schema_migrations'
  );
  let currentVersion = result?.version ?? 0;

  if (currentVersion >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  // Migration v1 (schema gốc)
  if (currentVersion < 1) {
    await db.execAsync(CREATE_TABLES_SQL);
    await db.runAsync(
      'INSERT INTO schema_migrations (version) VALUES (?)',
      [1]
    );
    currentVersion = 1;
  }

  // Ví dụ migration v2 (khi sau này cần thêm cột)
  // if (currentVersion < 2) {
  //   await db.execAsync(`ALTER TABLE stories ADD COLUMN new_column TEXT;`);
  //   await db.runAsync('INSERT INTO schema_migrations (version) VALUES (?)', [2]);
  //   currentVersion = 2;
  // }
}