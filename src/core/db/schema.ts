/**
 * Schema định nghĩa toàn bộ bảng cho vault_{user_id}.db
 * Primary key = TEXT (UUID)
 * Có bảng schema_migrations để hỗ trợ nâng cấp v1 → v2 → v3...
 */

export const CURRENT_SCHEMA_VERSION = 1;

export const CREATE_TABLES_SQL = `
-- Schema migrations
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY NOT NULL,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Stories (quyển sách)
CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  genre TEXT,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | ongoing | completed | hiatus
  cover_uri TEXT,
  cover_config_json TEXT, -- { titleX, titleY, titleScale, titleColor, authorX, authorY, imageScale, imageOffsetX, imageOffsetY }
  word_count_cache INTEGER NOT NULL DEFAULT 0,
  chapter_count_cache INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

-- Ý tưởng truyện
CREATE TABLE IF NOT EXISTS story_ideas (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  title TEXT,
  content TEXT NOT NULL,
  tags_json TEXT, -- string[]
  status TEXT NOT NULL DEFAULT 'new', -- new | in_progress | used
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Đa thế giới (không giới hạn)
CREATE TABLE IF NOT EXISTS worlds (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  details_json TEXT, -- { powerSystem, rules, factions, locations, ... }
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Nhân vật
CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  world_id TEXT,
  name TEXT NOT NULL,
  aliases_json TEXT, -- string[]
  role TEXT, -- protagonist | antagonist | supporting | ...
  bio TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE,
  FOREIGN KEY (world_id) REFERENCES worlds(id) ON DELETE SET NULL
);

-- Loại mối quan hệ (tùy biến + mặc định)
CREATE TABLE IF NOT EXISTS relationship_types (
  id TEXT PRIMARY KEY NOT NULL,
  story_id TEXT NOT NULL,
  label TEXT NOT NULL,           -- "Cha/Con", "Sư đồ"...
  inverse_label TEXT,            -- "Con/Cha", "Đồ đệ/Sư phụ" (null = dùng chung label)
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
  pair_group_id TEXT,            -- dùng để nhóm 2 chiều cùng 1 transaction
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
  chapter_number REAL NOT NULL DEFAULT 0, -- hỗ trợ 1, 1.5, 2...
  status TEXT NOT NULL DEFAULT 'draft', -- draft | editing | completed
  word_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
);

-- Lịch sử phiên bản chương (chống mất chữ)
CREATE TABLE IF NOT EXISTS chapter_revisions (
  id TEXT PRIMARY KEY NOT NULL,
  chapter_id TEXT NOT NULL,
  content TEXT NOT NULL,
  word_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
);

-- Cài đặt theo từng sách
CREATE TABLE IF NOT EXISTS book_settings (
  story_id TEXT PRIMARY KEY NOT NULL,
  character_autocomplete_enabled INTEGER NOT NULL DEFAULT 1,
  auto_indent INTEGER NOT NULL DEFAULT 1,
  paragraph_spacing INTEGER NOT NULL DEFAULT 1, -- 0 | 1 | 2
  editor_font_size INTEGER NOT NULL DEFAULT 16,
  reader_font_size INTEGER NOT NULL DEFAULT 18,
  reader_theme TEXT NOT NULL DEFAULT 'light', -- light | sepia | dark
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

export const DEFAULT_RELATIONSHIP_TYPES = [
  { label: 'Cha/Con', inverse_label: 'Con/Cha' },
  { label: 'Sư đồ', inverse_label: 'Đồ đệ/Sư phụ' },
  { label: 'Đạo lữ', inverse_label: 'Đạo lữ' },
  { label: 'Huynh đệ', inverse_label: 'Huynh đệ' },
  { label: 'Kẻ thù', inverse_label: 'Kẻ thù' },
  { label: 'Bằng hữu', inverse_label: 'Bằng hữu' },
  { label: 'Chủ/Tớ', inverse_label: 'Tớ/Chủ' },
  { label: 'Tình địch', inverse_label: 'Tình địch' },
];