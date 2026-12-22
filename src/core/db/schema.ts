/**
 * Schema mới nhất (v2).
 * Chỉ dùng CREATE TABLE IF NOT EXISTS + ALTER TABLE ADD COLUMN.
 * Không bao giờ DROP.
 */

export const CURRENT_SCHEMA_VERSION = 5;

export const CREATE_TABLES_SQL = `
-- Schema migrations
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY NOT NULL,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Stories
CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  genre TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  cover_uri TEXT,
  cover_config_json TEXT,
  word_count_cache INTEGER NOT NULL DEFAULT 0,
  chapter_count_cache INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

-- Ý tưởng
CREATE TABLE IF NOT EXISTS story_ideas (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  title TEXT,
  content TEXT NOT NULL,
  tags_json TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Thế giới
CREATE TABLE IF NOT EXISTS worlds (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  details_json TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Nhân vật (v2 sẽ ALTER thêm cột)
CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  world_id TEXT,
  name TEXT NOT NULL,
  aliases_json TEXT,
  role TEXT,
  bio TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE,
  FOREIGN KEY (world_id) REFERENCES worlds(id) ON DELETE SET NULL
);

-- Loại quan hệ (không còn seed cứng)
CREATE TABLE IF NOT EXISTS relationship_types (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  label TEXT NOT NULL,
  inverse_label TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Quan hệ nhân vật
CREATE TABLE IF NOT EXISTS character_relationships (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  from_character_id TEXT NOT NULL,
  to_character_id TEXT NOT NULL,
  relationship_type_id TEXT NOT NULL,
  is_bidirectional INTEGER NOT NULL DEFAULT 0,
  pair_group_id TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE,
  FOREIGN KEY (from_character_id) REFERENCES characters(id) ON DELETE CASCADE,
  FOREIGN KEY (to_character_id) REFERENCES characters(id) ON DELETE CASCADE,
  FOREIGN KEY (relationship_type_id) REFERENCES relationship_types(id) ON DELETE CASCADE
);

-- Chương
CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  chapter_number REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  word_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Lịch sử phiên bản chương
CREATE TABLE IF NOT EXISTS chapter_revisions (
  id TEXT PRIMARY KEY NOT NULL,
  chapter_id TEXT NOT NULL,
  content TEXT NOT NULL,
  word_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
);

-- Cài đặt theo sách
CREATE TABLE IF NOT EXISTS book_settings (
  story_id TEXT PRIMARY KEY NOT NULL,
  character_autocomplete_enabled INTEGER NOT NULL DEFAULT 1,
  auto_indent INTEGER NOT NULL DEFAULT 1,
  paragraph_spacing INTEGER NOT NULL DEFAULT 1,
  editor_font_size INTEGER NOT NULL DEFAULT 16,
  reader_font_size INTEGER NOT NULL DEFAULT 18,
  reader_theme TEXT NOT NULL DEFAULT 'dark',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_stories_deleted ON stories(deleted_at);
CREATE INDEX IF NOT EXISTS idx_story_ideas_story ON story_ideas(story_id);
CREATE INDEX IF NOT EXISTS idx_worlds_story ON worlds(story_id);
CREATE INDEX IF NOT EXISTS idx_characters_story ON characters(story_id);
CREATE INDEX IF NOT EXISTS idx_characters_world ON characters(world_id);
CREATE INDEX IF NOT EXISTS idx_rel_types_story ON relationship_types(story_id);
CREATE INDEX IF NOT EXISTS idx_char_rel_story ON character_relationships(story_id);
CREATE INDEX IF NOT EXISTS idx_char_rel_from ON character_relationships(from_character_id);
CREATE INDEX IF NOT EXISTS idx_char_rel_to ON character_relationships(to_character_id);
CREATE INDEX IF NOT EXISTS idx_chapters_story ON chapters(story_id);
CREATE INDEX IF NOT EXISTS idx_chapter_revisions_chapter ON chapter_revisions(chapter_id);
`;

/**
 * Seed trung tính — chỉ dùng khi taxonomy kind còn trống.
 * User có toàn quyền sửa / ẩn / xóa.
 */
export const DEFAULT_TAXONOMY_SEEDS: {
  kind: 'gender' | 'genre' | 'character_role';
  label: string;
  value: string;
  is_default?: boolean;
}[] = [
  // Giới tính
  { kind: 'gender', label: 'Nam', value: 'male' },
  { kind: 'gender', label: 'Nữ', value: 'female' },
  { kind: 'gender', label: 'Khác', value: 'other' },
  { kind: 'gender', label: 'Chưa rõ', value: 'unknown', is_default: true },
  // Thể loại (trung tính)
  { kind: 'genre', label: 'Đô thị', value: 'urban' },
  { kind: 'genre', label: 'Khoa huyễn', value: 'scifi' },
  { kind: 'genre', label: 'Kỳ ảo', value: 'fantasy' },
  { kind: 'genre', label: 'Lãng mạn', value: 'romance' },
  { kind: 'genre', label: 'Trinh thám', value: 'mystery' },
  { kind: 'genre', label: 'Lịch sử', value: 'historical' },
  { kind: 'genre', label: 'Phiêu lưu', value: 'adventure' },
  { kind: 'genre', label: 'Khác', value: 'other' },
  // Vai trò nhân vật
  { kind: 'character_role', label: 'Nhân vật chính', value: 'protagonist' },
  { kind: 'character_role', label: 'Đối kháng', value: 'antagonist' },
  { kind: 'character_role', label: 'Phụ', value: 'supporting' },
  { kind: 'character_role', label: 'Chỉ dẫn / Cố vấn', value: 'mentor' },
  { kind: 'character_role', label: 'Tình cảm', value: 'love_interest' },
  { kind: 'character_role', label: 'Xuất hiện thoáng', value: 'side' },
  { kind: 'character_role', label: 'Khác', value: 'other' },
];