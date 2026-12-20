import * as Crypto from 'expo-crypto';
import { getCurrentVault } from '../../core/db/vaultManager';
import { World, WorldDetails } from '../../shared/types/story';

export async function getWorldsByStory(storyId: string): Promise<World[]> {
  const db = getCurrentVault();
  return db.getAllAsync<World>(
    `SELECT * FROM worlds WHERE story_id = ? ORDER BY sort_order ASC, created_at ASC`,
    [storyId]
  );
}

export async function createWorld(params: {
  storyId: string;
  name: string;
  description?: string;
  details?: WorldDetails;
}): Promise<World> {
  const db = getCurrentVault();
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  // Lấy sort_order tiếp theo
  const maxOrder = await db.getFirstAsync<{ max: number }>(
    'SELECT MAX(sort_order) as max FROM worlds WHERE story_id = ?',
    [params.storyId]
  );
  const sortOrder = (maxOrder?.max ?? -1) + 1;

  await db.runAsync(
    `INSERT INTO worlds (id, story_id, name, description, details_json, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.name.trim(),
      params.description?.trim() || null,
      params.details ? JSON.stringify(params.details) : null,
      sortOrder,
      now,
      now,
    ]
  );

  const world = await db.getFirstAsync<World>(
    'SELECT * FROM worlds WHERE id = ?',
    [id]
  );
  if (!world) throw new Error('Không thể tạo thế giới');
  return world;
}

export async function updateWorld(
  id: string,
  updates: Partial<{
    name: string;
    description: string;
    details_json: string;
    sort_order: number;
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
    `UPDATE worlds SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteWorld(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM worlds WHERE id = ?', [id]);
}

export function parseWorldDetails(json: string | null): WorldDetails {
  if (!json) return {};
  try {
    return JSON.parse(json);
  } catch {
    return {};
  }
}