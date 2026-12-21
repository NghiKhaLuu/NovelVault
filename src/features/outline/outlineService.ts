import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';

export interface OutlineItem {
  id: string;
  story_id: string;
  title: string;
  content: string | null;
  parent_id: string | null;
  sort_order: number;
  status: string | null;
  created_at: string;
  updated_at: string;
}

export async function getOutlineItems(storyId: string): Promise<OutlineItem[]> {
  const db = getCurrentVault();
  return db.getAllAsync<OutlineItem>(
    `SELECT * FROM outline_items WHERE story_id = ? ORDER BY sort_order ASC, created_at ASC`,
    [storyId]
  );
}

export async function createOutlineItem(params: {
  storyId: string;
  title: string;
  content?: string;
  parentId?: string | null;
  status?: string;
}): Promise<OutlineItem> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  const max = await db.getFirstAsync<{ m: number }>(
    'SELECT MAX(sort_order) as m FROM outline_items WHERE story_id = ?',
    [params.storyId]
  );

  await db.runAsync(
    `INSERT INTO outline_items (id, story_id, title, content, parent_id, sort_order, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.title.trim(),
      params.content?.trim() || null,
      params.parentId ?? null,
      (max?.m ?? -1) + 1,
      params.status || 'planned',
      now,
      now,
    ]
  );

  const row = await db.getFirstAsync<OutlineItem>(
    'SELECT * FROM outline_items WHERE id = ?',
    [id]
  );
  if (!row) throw new Error('Không thể tạo dàn ý');
  return row;
}

export async function updateOutlineItem(
  id: string,
  updates: Partial<{
    title: string;
    content: string | null;
    parent_id: string | null;
    sort_order: number;
    status: string | null;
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

  await db.runAsync(`UPDATE outline_items SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function deleteOutlineItem(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM outline_items WHERE id = ?', [id]);
}