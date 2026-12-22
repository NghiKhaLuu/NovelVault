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
async function migrateToV3(db: SQLiteDatabase): Promise<void> {
  // Timeline / Sự kiện
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS timeline_events (
      id TEXT PRIMARY KEY NOT NULL,
      story_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      event_date TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      related_character_ids_json TEXT,
      related_location_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
    );
  `);

  // Địa điểm / Bối cảnh
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY NOT NULL,
      story_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      details_json TEXT,
      parent_location_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
    );
  `);

  // Glossary / Lore (vật phẩm, tổ chức, thuật ngữ)
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS glossary_entries (
      id TEXT PRIMARY KEY NOT NULL,
      story_id TEXT NOT NULL,
      term TEXT NOT NULL,
      category TEXT, -- item | organization | term | other
      definition TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
    );
  `);

  // Dàn ý / Arcs
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS outline_items (
      id TEXT PRIMARY KEY NOT NULL,
      story_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT,
      parent_id TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT DEFAULT 'planned',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
    );
  `);

  // Ghi chú & Todo
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY NOT NULL,
      story_id TEXT NOT NULL,
      title TEXT,
      content TEXT NOT NULL,
      is_todo INTEGER NOT NULL DEFAULT 0,
      is_done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
    );
  `);

  // Mục tiêu viết
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS writing_goals (
      id TEXT PRIMARY KEY NOT NULL,
      story_id TEXT NOT NULL,
      title TEXT NOT NULL,
      target_words INTEGER,
      deadline TEXT,
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
    );
  `);

  // Indexes
  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_timeline_story ON timeline_events(story_id);
    CREATE INDEX IF NOT EXISTS idx_locations_story ON locations(story_id);
    CREATE INDEX IF NOT EXISTS idx_glossary_story ON glossary_entries(story_id);
    CREATE INDEX IF NOT EXISTS idx_outline_story ON outline_items(story_id);
    CREATE INDEX IF NOT EXISTS idx_notes_story ON notes(story_id);
    CREATE INDEX IF NOT EXISTS idx_goals_story ON writing_goals(story_id);
  `);

  await setVersion(db, 3);
  console.log('[migration] Migrated to v3 successfully');
}
async function migrateToV4(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS sync_queue (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL, -- create | update | delete
      payload_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT
    );

    CREATE TABLE IF NOT EXISTS drive_backup_meta (
      id TEXT PRIMARY KEY NOT NULL,
      drive_file_id TEXT,
      file_name TEXT NOT NULL,
      schema_version INTEGER,
      app_version TEXT,
      checksum TEXT,
      story_count INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  await setVersion(db, 4);
}

async function migrateToV5(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS taxonomies (
      id TEXT PRIMARY KEY NOT NULL,
      story_id TEXT,
      kind TEXT NOT NULL,
      label TEXT NOT NULL,
      value TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_taxonomies_kind ON taxonomies(kind);
    CREATE INDEX IF NOT EXISTS idx_taxonomies_story ON taxonomies(story_id);
    CREATE INDEX IF NOT EXISTS idx_taxonomies_kind_value ON taxonomies(kind, value);
  `);
  await setVersion(db, 5);
  console.log('[migration] Migrated to v5 successfully');
}

export async function runMigrations(
  db: SQLiteDatabase,
  userId?: string
): Promise<void> {
  const current = await getCurrentVersion(db);

  if (current >= CURRENT_SCHEMA_VERSION) return;

  if (userId && current > 0) {
    await createLocalDbSnapshot(userId, current);
  }

  if (current < 1) {
    await db.execAsync(CREATE_TABLES_SQL);
    await setVersion(db, 1);
  }
  if (current < 2) {
    await migrateToV2(db);
  }
  if (current < 3) {
    await migrateToV3(db);
  }
  if (current < 4) {
    await migrateToV4(db);
  }
  if (current < 5) {
    await migrateToV5(db);
  }
}
