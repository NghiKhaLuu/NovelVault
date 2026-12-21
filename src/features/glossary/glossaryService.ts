import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';

export type GlossaryCategory = 'item' | 'organization' | 'term' | 'other';

export interface GlossaryEntry {
  id: string;
  story_id: string;
  term: string;
  category: string | null;
  definition: string | null;
  details_json: string | null;
  created_at: string;
  updated_at: string;
}

export async function getGlossaryEntries(storyId: string): Promise<GlossaryEntry[]> {
  const db = getCurrentVault();
  return db.getAllAsync<GlossaryEntry>(
    `SELECT * FROM glossary_entries WHERE story_id = ? ORDER BY term COLLATE NOCASE ASC`,
    [storyId]
  );
}

export async function createGlossaryEntry(params: {
  storyId: string;
  term: string;
  category?: GlossaryCategory | string;
  definition?: string;
  details?: Record<string, any>;
}): Promise<GlossaryEntry> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO glossary_entries (id, story_id, term, category, definition, details_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.term.trim(),
      params.category || 'term',
      params.definition?.trim() || null,
      params.details ? JSON.stringify(params.details) : null,
      now,
      now,
    ]
  );

  const row = await db.getFirstAsync<GlossaryEntry>(
    'SELECT * FROM glossary_entries WHERE id = ?',
    [id]
  );
  if (!row) throw new Error('Không thể tạo mục thuật ngữ');
  return row;
}

export async function updateGlossaryEntry(
  id: string,
  updates: Partial<{
    term: string;
    category: string | null;
    definition: string | null;
    details_json: string | null;
  }>
): Promise<void> {
  const db = getCurrentVault();
  const fields: string[] = [];
  const values: any[] = [];

  Object.entries(updates).forEach(([k, v]) => {
    if (v !== undefined) {
      fields.push(`${k} = ?`);
      values.push(v);
    }
  });
  if (!fields.length) return;

  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  await db.runAsync(`UPDATE glossary_entries SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function deleteGlossaryEntry(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM glossary_entries WHERE id = ?', [id]);
}