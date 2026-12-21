import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';

export interface Location {
  id: string;
  story_id: string;
  name: string;
  description: string | null;
  details_json: string | null;
  parent_location_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function getLocations(storyId: string): Promise<Location[]> {
  const db = getCurrentVault();
  return db.getAllAsync<Location>(
    `SELECT * FROM locations WHERE story_id = ? ORDER BY name COLLATE NOCASE ASC`,
    [storyId]
  );
}

export async function createLocation(params: {
  storyId: string;
  name: string;
  description?: string;
  details?: Record<string, any>;
  parentLocationId?: string | null;
}): Promise<Location> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO locations (id, story_id, name, description, details_json, parent_location_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.name.trim(),
      params.description?.trim() || null,
      params.details ? JSON.stringify(params.details) : null,
      params.parentLocationId ?? null,
      now,
      now,
    ]
  );

  const row = await db.getFirstAsync<Location>('SELECT * FROM locations WHERE id = ?', [id]);
  if (!row) throw new Error('Không thể tạo địa điểm');
  return row;
}

export async function updateLocation(
  id: string,
  updates: Partial<{
    name: string;
    description: string | null;
    details_json: string | null;
    parent_location_id: string | null;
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

  await db.runAsync(`UPDATE locations SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function deleteLocation(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM locations WHERE id = ?', [id]);
}