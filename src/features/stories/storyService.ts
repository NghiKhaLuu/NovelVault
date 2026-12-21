import { generateId } from '../../core/id';
import { getCurrentVault, seedDefaultRelationshipTypes } from '../../core/db/vaultManager';
import { CoverConfig, StoryStatus } from '../../shared/types';

export interface Story {
  id: string;
  title: string;
  description: string | null;
  genre: string | null;
  status: StoryStatus;
  cover_uri: string | null;
  cover_config_json: string | null;
  word_count_cache: number;
  chapter_count_cache: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export async function createStory(params: {
  title: string;
  description?: string;
  genre?: string;
  status?: StoryStatus;
  coverUri?: string | null;
  coverConfig?: CoverConfig | null;
}): Promise<Story> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  const coverConfigJson = params.coverConfig
    ? JSON.stringify(params.coverConfig)
    : null;

  await db.runAsync(
    `INSERT INTO stories (
      id, title, description, genre, status, cover_uri, cover_config_json,
      word_count_cache, chapter_count_cache, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    [
      id,
      params.title.trim(),
      params.description?.trim() || null,
      params.genre || null,
      params.status || 'draft',
      params.coverUri || null,
      coverConfigJson,
      now,
      now,
    ]
  );

  // Không còn seed relationship types cứng
  await seedDefaultRelationshipTypes(db, id);

  await db.runAsync(`INSERT INTO book_settings (story_id) VALUES (?)`, [id]);

  const story = await db.getFirstAsync<Story>(
    'SELECT * FROM stories WHERE id = ?',
    [id]
  );
  if (!story) throw new Error('Không thể tạo truyện');
  return story;
}

export async function getStories(): Promise<Story[]> {
  const db = getCurrentVault();
  return db.getAllAsync<Story>(
    `SELECT * FROM stories WHERE deleted_at IS NULL ORDER BY updated_at DESC`
  );
}

export async function getStoryById(id: string): Promise<Story | null> {
  const db = getCurrentVault();
  return db.getFirstAsync<Story>(
    'SELECT * FROM stories WHERE id = ? AND deleted_at IS NULL',
    [id]
  );
}

export async function updateStory(
  id: string,
  updates: Partial<{
    title: string;
    description: string | null;
    genre: string | null;
    status: StoryStatus;
    cover_uri: string | null;
    cover_config_json: string | null;
  }>
): Promise<void> {
  const db = getCurrentVault();
  const fields: string[] = [];
  const values: any[] = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  });

  if (fields.length === 0) return;

  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  await db.runAsync(
    `UPDATE stories SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function softDeleteStory(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync(
    `UPDATE stories SET deleted_at = ?, updated_at = ? WHERE id = ?`,
    [new Date().toISOString(), new Date().toISOString(), id]
  );
}

export function parseCoverConfig(json: string | null): CoverConfig {
  if (!json) {
    return {
      titleX: 0.5,
      titleY: 0.35,
      titleScale: 1,
      titleColor: '#ffffff',
      authorX: 0.5,
      authorY: 0.55,
      authorScale: 0.85,
      authorColor: '#e2e8f0',
      imageScale: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
    };
  }
  try {
    return JSON.parse(json);
  } catch {
    return parseCoverConfig(null);
  }
}