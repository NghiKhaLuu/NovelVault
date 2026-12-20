import * as Crypto from 'expo-crypto';
import { getCurrentVault } from '../../core/db/vaultManager';
import {
  Character,
  RelationshipType,
  CharacterRelationship,
} from '../../shared/types/character';

export async function getCharactersByStory(storyId: string): Promise<Character[]> {
  const db = getCurrentVault();
  return db.getAllAsync<Character>(
    `SELECT * FROM characters WHERE story_id = ? ORDER BY name COLLATE NOCASE ASC`,
    [storyId]
  );
}

export async function getCharacterById(id: string): Promise<Character | null> {
  const db = getCurrentVault();
  return db.getFirstAsync<Character>('SELECT * FROM characters WHERE id = ?', [id]);
}

export async function createCharacter(params: {
  storyId: string;
  name: string;
  aliases?: string[];
  role?: string;
  worldId?: string | null;
  bio?: string;
  details?: Record<string, any>;
}): Promise<Character> {
  const db = getCurrentVault();
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO characters (
      id, story_id, world_id, name, aliases_json, role, bio, details_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.worldId ?? null,
      params.name.trim(),
      params.aliases ? JSON.stringify(params.aliases) : null,
      params.role || null,
      params.bio?.trim() || null,
      params.details ? JSON.stringify(params.details) : null,
      now,
      now,
    ]
  );

  const char = await getCharacterById(id);
  if (!char) throw new Error('Không thể tạo nhân vật');
  return char;
}

export async function updateCharacter(
  id: string,
  updates: Partial<{
    name: string;
    aliases_json: string;
    role: string;
    world_id: string | null;
    bio: string;
    details_json: string;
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
    `UPDATE characters SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteCharacter(id: string): Promise<void> {
  const db = getCurrentVault();
  // Xóa quan hệ liên quan trước
  await db.runAsync(
    `DELETE FROM character_relationships WHERE from_character_id = ? OR to_character_id = ?`,
    [id, id]
  );
  await db.runAsync('DELETE FROM characters WHERE id = ?', [id]);
}

// ==================== Relationship Types ====================

export async function getRelationshipTypes(storyId: string): Promise<RelationshipType[]> {
  const db = getCurrentVault();
  return db.getAllAsync<RelationshipType>(
    `SELECT * FROM relationship_types WHERE story_id = ? ORDER BY is_default DESC, label ASC`,
    [storyId]
  );
}

export async function createRelationshipType(params: {
  storyId: string;
  label: string;
  inverseLabel?: string | null;
}): Promise<RelationshipType> {
  const db = getCurrentVault();
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO relationship_types (id, story_id, label, inverse_label, is_default, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`,
    [id, params.storyId, params.label.trim(), params.inverseLabel?.trim() || null, now]
  );

  const rt = await db.getFirstAsync<RelationshipType>(
    'SELECT * FROM relationship_types WHERE id = ?',
    [id]
  );
  if (!rt) throw new Error('Không thể tạo loại quan hệ');
  return rt;
}

export async function deleteRelationshipType(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM character_relationships WHERE relationship_type_id = ?', [id]);
  await db.runAsync('DELETE FROM relationship_types WHERE id = ?', [id]);
}

// ==================== Character Relationships ====================

export async function getRelationshipsByStory(
  storyId: string
): Promise<CharacterRelationship[]> {
  const db = getCurrentVault();
  return db.getAllAsync<CharacterRelationship>(
    `SELECT * FROM character_relationships WHERE story_id = ?`,
    [storyId]
  );
}

export async function getRelationshipsOfCharacter(
  characterId: string
): Promise<CharacterRelationship[]> {
  const db = getCurrentVault();
  return db.getAllAsync<CharacterRelationship>(
    `SELECT * FROM character_relationships 
     WHERE from_character_id = ? OR to_character_id = ?`,
    [characterId, characterId]
  );
}

/**
 * Thêm quan hệ. Nếu isBidirectional = true thì tạo bản ghi ngược trong cùng transaction.
 */
export async function addRelationship(params: {
  storyId: string;
  fromCharacterId: string;
  toCharacterId: string;
  relationshipTypeId: string;
  isBidirectional: boolean;
  note?: string;
}): Promise<void> {
  if (params.fromCharacterId === params.toCharacterId) {
    throw new Error('Không thể tạo quan hệ với chính mình');
  }

  const db = getCurrentVault();
  const pairGroupId = params.isBidirectional ? Crypto.randomUUID() : null;
  const now = new Date().toISOString();

  // Lấy inverse_label
  const relType = await db.getFirstAsync<RelationshipType>(
    'SELECT * FROM relationship_types WHERE id = ?',
    [params.relationshipTypeId]
  );
  if (!relType) throw new Error('Loại quan hệ không tồn tại');

  await db.withTransactionAsync(async () => {
    // Bản ghi chiều xuôi
    const id1 = Crypto.randomUUID();
    await db.runAsync(
      `INSERT INTO character_relationships (
        id, story_id, from_character_id, to_character_id, relationship_type_id,
        is_bidirectional, pair_group_id, note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id1,
        params.storyId,
        params.fromCharacterId,
        params.toCharacterId,
        params.relationshipTypeId,
        params.isBidirectional ? 1 : 0,
        pairGroupId,
        params.note?.trim() || null,
        now,
        now,
      ]
    );

    // Bản ghi chiều ngược (nếu bật)
    if (params.isBidirectional) {
      const id2 = Crypto.randomUUID();
      await db.runAsync(
        `INSERT INTO character_relationships (
          id, story_id, from_character_id, to_character_id, relationship_type_id,
          is_bidirectional, pair_group_id, note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
        [
          id2,
          params.storyId,
          params.toCharacterId,
          params.fromCharacterId,
          params.relationshipTypeId, // dùng cùng type, label hiển thị sẽ lấy inverse nếu có
          pairGroupId,
          params.note?.trim() || null,
          now,
          now,
        ]
      );
    }
  });
}

/**
 * Xóa quan hệ. Nếu có pair_group_id thì xóa cả cặp 2 chiều.
 */
export async function removeRelationship(id: string): Promise<void> {
  const db = getCurrentVault();
  const rel = await db.getFirstAsync<CharacterRelationship>(
    'SELECT * FROM character_relationships WHERE id = ?',
    [id]
  );
  if (!rel) return;

  if (rel.pair_group_id) {
    await db.runAsync(
      'DELETE FROM character_relationships WHERE pair_group_id = ?',
      [rel.pair_group_id]
    );
  } else {
    await db.runAsync('DELETE FROM character_relationships WHERE id = ?', [id]);
  }
}

export function parseAliases(json: string | null): string[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}