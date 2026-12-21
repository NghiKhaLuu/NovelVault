import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';

export interface WritingGoal {
  id: string;
  story_id: string;
  title: string;
  target_words: number | null;
  deadline: string | null;
  is_completed: number;
  created_at: string;
  updated_at: string;
}

export async function getGoals(storyId: string): Promise<WritingGoal[]> {
  const db = getCurrentVault();
  return db.getAllAsync<WritingGoal>(
    `SELECT * FROM writing_goals WHERE story_id = ? ORDER BY is_completed ASC, deadline ASC`,
    [storyId]
  );
}

export async function createGoal(params: {
  storyId: string;
  title: string;
  targetWords?: number;
  deadline?: string;
}): Promise<WritingGoal> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO writing_goals (id, story_id, title, target_words, deadline, is_completed, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      params.storyId,
      params.title.trim(),
      params.targetWords ?? null,
      params.deadline || null,
      now,
      now,
    ]
  );

  const row = await db.getFirstAsync<WritingGoal>(
    'SELECT * FROM writing_goals WHERE id = ?',
    [id]
  );
  if (!row) throw new Error('Không thể tạo mục tiêu');
  return row;
}

export async function updateGoal(
  id: string,
  updates: Partial<{
    title: string;
    target_words: number | null;
    deadline: string | null;
    is_completed: number;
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

  await db.runAsync(`UPDATE writing_goals SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function toggleGoalCompleted(id: string, completed: boolean): Promise<void> {
  await updateGoal(id, { is_completed: completed ? 1 : 0 });
}

export async function deleteGoal(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM writing_goals WHERE id = ?', [id]);
}

/** Lấy tổng số chữ hiện tại của truyện (từ cache) */
export async function getStoryWordCount(storyId: string): Promise<number> {
  const db = getCurrentVault();
  const row = await db.getFirstAsync<{ word_count_cache: number }>(
    'SELECT word_count_cache FROM stories WHERE id = ?',
    [storyId]
  );
  return row?.word_count_cache ?? 0;
}