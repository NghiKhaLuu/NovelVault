import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';

export interface Note {
  id: string;
  story_id: string;
  title: string | null;
  content: string;
  is_todo: number;
  is_done: number;
  created_at: string;
  updated_at: string;
}

export async function getNotes(storyId: string): Promise<Note[]> {
  const db = getCurrentVault();
  return db.getAllAsync<Note>(
    `SELECT * FROM notes WHERE story_id = ? ORDER BY is_todo DESC, is_done ASC, updated_at DESC`,
    [storyId]
  );
}

export async function createNote(params: {
  storyId: string;
  title?: string;
  content: string;
  isTodo?: boolean;
}): Promise<Note> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO notes (id, story_id, title, content, is_todo, is_done, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      params.storyId,
      params.title?.trim() || null,
      params.content.trim(),
      params.isTodo ? 1 : 0,
      now,
      now,
    ]
  );

  const row = await db.getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', [id]);
  if (!row) throw new Error('Không thể tạo ghi chú');
  return row;
}

export async function updateNote(
  id: string,
  updates: Partial<{
    title: string | null;
    content: string;
    is_todo: number;
    is_done: number;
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

  await db.runAsync(`UPDATE notes SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function toggleNoteDone(id: string, done: boolean): Promise<void> {
  await updateNote(id, { is_done: done ? 1 : 0 });
}

export async function deleteNote(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
}