import * as Crypto from 'expo-crypto';
import { getCurrentVault } from '../../core/db/vaultManager';
import { StoryIdea } from '../../shared/types/story';
import { IdeaStatus } from '../../shared/types';

export async function getIdeasByStory(storyId: string): Promise<StoryIdea[]> {
  const db = getCurrentVault();
  return db.getAllAsync<StoryIdea>(
    `SELECT * FROM story_ideas WHERE story_id = ? ORDER BY updated_at DESC`,
    [storyId]
  );
}

export async function createIdea(params: {
  storyId: string;
  title?: string;
  content: string;
  tags?: string[];
  status?: IdeaStatus;
}): Promise<StoryIdea> {
  const db = getCurrentVault();
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO story_ideas (id, story_id, title, content, tags_json, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.title?.trim() || null,
      params.content.trim(),
      params.tags ? JSON.stringify(params.tags) : null,
      params.status || 'new',
      now,
      now,
    ]
  );

  const idea = await db.getFirstAsync<StoryIdea>(
    'SELECT * FROM story_ideas WHERE id = ?',
    [id]
  );
  if (!idea) throw new Error('Không thể tạo ý tưởng');
  return idea;
}

export async function updateIdea(
  id: string,
  updates: Partial<{
    title: string;
    content: string;
    tags_json: string;
    status: IdeaStatus;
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
    `UPDATE story_ideas SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteIdea(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM story_ideas WHERE id = ?', [id]);
}