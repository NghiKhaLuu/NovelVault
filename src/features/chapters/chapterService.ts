import * as Crypto from 'expo-crypto';
import { getCurrentVault } from '../../core/db/vaultManager';

export interface Chapter {
  id: string;
  story_id: string;
  title: string;
  content: string;
  chapter_number: number;
  status: 'draft' | 'editing' | 'completed';
  word_count: number;
  created_at: string;
  updated_at: string;
}

export interface ChapterRevision {
  id: string;
  chapter_id: string;
  content: string;
  word_count: number;
  created_at: string;
}

export interface BookSettings {
  story_id: string;
  character_autocomplete_enabled: number;
  auto_indent: number;
  paragraph_spacing: number;
  editor_font_size: number;
  reader_font_size: number;
  reader_theme: 'light' | 'sepia' | 'dark';
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

export async function getChaptersByStory(storyId: string): Promise<Chapter[]> {
  const db = getCurrentVault();
  return db.getAllAsync<Chapter>(
    `SELECT * FROM chapters WHERE story_id = ? ORDER BY chapter_number ASC`,
    [storyId]
  );
}

export async function getChapterById(id: string): Promise<Chapter | null> {
  const db = getCurrentVault();
  return db.getFirstAsync<Chapter>('SELECT * FROM chapters WHERE id = ?', [id]);
}

export async function createChapter(params: {
  storyId: string;
  title: string;
  chapterNumber?: number;
}): Promise<Chapter> {
  const db = getCurrentVault();
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  let number = params.chapterNumber;
  if (number === undefined) {
    const max = await db.getFirstAsync<{ max: number }>(
      'SELECT MAX(chapter_number) as max FROM chapters WHERE story_id = ?',
      [params.storyId]
    );
    number = (max?.max ?? 0) + 1;
  }

  await db.runAsync(
    `INSERT INTO chapters (
      id, story_id, title, content, chapter_number, status, word_count, created_at, updated_at
    ) VALUES (?, ?, ?, '', ?, 'draft', 0, ?, ?)`,
    [id, params.storyId, params.title.trim(), number, now, now]
  );

  // Cập nhật cache
  await updateStoryChapterCount(params.storyId);

  const chapter = await getChapterById(id);
  if (!chapter) throw new Error('Không thể tạo chương');
  return chapter;
}

export async function updateChapterContent(
  id: string,
  content: string,
  title?: string,
  status?: Chapter['status']
): Promise<void> {
  const db = getCurrentVault();
  const wordCount = countWords(content);
  const now = new Date().toISOString();

  const fields = ['content = ?', 'word_count = ?', 'updated_at = ?'];
  const values: any[] = [content, wordCount, now];

  if (title !== undefined) {
    fields.push('title = ?');
    values.push(title.trim());
  }
  if (status !== undefined) {
    fields.push('status = ?');
    values.push(status);
  }

  values.push(id);

  await db.runAsync(
    `UPDATE chapters SET ${fields.join(', ')} WHERE id = ?`,
    values
  );

  // Lưu revision (giữ tối đa 20 bản gần nhất)
  const revId = Crypto.randomUUID();
  await db.runAsync(
    `INSERT INTO chapter_revisions (id, chapter_id, content, word_count, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [revId, id, content, wordCount, now]
  );

  // Xóa revision cũ
  await db.runAsync(
    `DELETE FROM chapter_revisions WHERE chapter_id = ? AND id NOT IN (
      SELECT id FROM chapter_revisions WHERE chapter_id = ? ORDER BY created_at DESC LIMIT 20
    )`,
    [id, id]
  );

  // Cập nhật word_count_cache của story
  const chapter = await getChapterById(id);
  if (chapter) {
    await updateStoryWordCount(chapter.story_id);
  }
}

export async function deleteChapter(id: string): Promise<void> {
  const db = getCurrentVault();
  const chapter = await getChapterById(id);
  await db.runAsync('DELETE FROM chapter_revisions WHERE chapter_id = ?', [id]);
  await db.runAsync('DELETE FROM chapters WHERE id = ?', [id]);
  if (chapter) {
    await updateStoryChapterCount(chapter.story_id);
    await updateStoryWordCount(chapter.story_id);
  }
}

export async function reorderChapter(
  id: string,
  newNumber: number
): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync(
    'UPDATE chapters SET chapter_number = ?, updated_at = ? WHERE id = ?',
    [newNumber, new Date().toISOString(), id]
  );
}

async function updateStoryChapterCount(storyId: string) {
  const db = getCurrentVault();
  const result = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM chapters WHERE story_id = ?',
    [storyId]
  );
  await db.runAsync(
    'UPDATE stories SET chapter_count_cache = ?, updated_at = ? WHERE id = ?',
    [result?.count ?? 0, new Date().toISOString(), storyId]
  );
}

async function updateStoryWordCount(storyId: string) {
  const db = getCurrentVault();
  const result = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(word_count), 0) as total FROM chapters WHERE story_id = ?',
    [storyId]
  );
  await db.runAsync(
    'UPDATE stories SET word_count_cache = ?, updated_at = ? WHERE id = ?',
    [result?.total ?? 0, new Date().toISOString(), storyId]
  );
}

export async function getBookSettings(storyId: string): Promise<BookSettings> {
  const db = getCurrentVault();
  let settings = await db.getFirstAsync<BookSettings>(
    'SELECT * FROM book_settings WHERE story_id = ?',
    [storyId]
  );
  if (!settings) {
    await db.runAsync('INSERT INTO book_settings (story_id) VALUES (?)', [storyId]);
    settings = await db.getFirstAsync<BookSettings>(
      'SELECT * FROM book_settings WHERE story_id = ?',
      [storyId]
    );
  }
  return settings!;
}

export async function updateBookSettings(
  storyId: string,
  updates: Partial<{
    character_autocomplete_enabled: number;
    auto_indent: number;
    paragraph_spacing: number;
    editor_font_size: number;
    reader_font_size: number;
    reader_theme: string;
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
  values.push(storyId);

  await db.runAsync(
    `UPDATE book_settings SET ${fields.join(', ')} WHERE story_id = ?`,
    values
  );
}

export async function getRevisions(chapterId: string): Promise<ChapterRevision[]> {
  const db = getCurrentVault();
  return db.getAllAsync<ChapterRevision>(
    `SELECT * FROM chapter_revisions WHERE chapter_id = ? ORDER BY created_at DESC LIMIT 20`,
    [chapterId]
  );
}