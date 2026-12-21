import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';

export interface TimelineEvent {
  id: string;
  story_id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  sort_order: number;
  related_character_ids_json: string | null;
  related_location_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function getEvents(storyId: string): Promise<TimelineEvent[]> {
  const db = getCurrentVault();
  return db.getAllAsync(
    `SELECT * FROM timeline_events WHERE story_id = ? ORDER BY sort_order ASC, event_date ASC`,
    [storyId]
  );
}

export async function createEvent(params: {
  storyId: string;
  title: string;
  description?: string;
  eventDate?: string;
}): Promise<TimelineEvent> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();
  const max = await db.getFirstAsync<{ m: number }>(
    'SELECT MAX(sort_order) as m FROM timeline_events WHERE story_id = ?',
    [params.storyId]
  );
  await db.runAsync(
    `INSERT INTO timeline_events (id, story_id, title, description, event_date, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.title.trim(),
      params.description?.trim() || null,
      params.eventDate || null,
      (max?.m ?? -1) + 1,
      now,
      now,
    ]
  );
  return (await db.getFirstAsync('SELECT * FROM timeline_events WHERE id = ?', [id]))!;
}

export async function updateEvent(id: string, updates: Partial<{ title: string; description: string; event_date: string }>) {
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
  await db.runAsync(`UPDATE timeline_events SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function deleteEvent(id: string) {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM timeline_events WHERE id = ?', [id]);
}