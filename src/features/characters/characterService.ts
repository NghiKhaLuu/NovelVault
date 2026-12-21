import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';
import {
  Character,
  RelationshipType,
  CharacterRelationship,
  CharacterGender,
} from '../../shared/types/character';
import * as FileSystem from 'expo-file-system/legacy';

const AVATAR_DIR = `${FileSystem.documentDirectory}avatars/`;

async function ensureAvatarDir() {
  const info = await FileSystem.getInfoAsync(AVATAR_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(AVATAR_DIR, { intermediates: true });
  }
}

/** Copy ảnh từ cache/picker sang documentDirectory để bền vững */
export async function persistAvatar(tempUri: string, characterId: string): Promise<string> {
  await ensureAvatarDir();
  const ext = tempUri.split('.').pop()?.toLowerCase() || 'jpg';
  const dest = `${AVATAR_DIR}${characterId}.${ext}`;
  await FileSystem.copyAsync({ from: tempUri, to: dest });
  return dest;
}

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
  role?: string | null;
  worldId?: string | null;
  bio?: string;
  gender?: CharacterGender;
  ageText?: string;
  appearance?: string;
  personality?: string;
  motivation?: string;
  avatarUri?: string | null;
  customFields?: Record<string, string>;
}): Promise<Character> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  let finalAvatar: string | null = null;
  if (params.avatarUri) {
    try {
      finalAvatar = await persistAvatar(params.avatarUri, id);
    } catch {
      finalAvatar = params.avatarUri; // fallback
    }
  }

  await db.runAsync(
    `INSERT INTO characters (
      id, story_id, world_id, name, aliases_json, role, bio, details_json,
      gender, age_text, appearance, personality, motivation, avatar_uri,
      graph_x, graph_y, custom_fields_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)`,
    [
      id,
      params.storyId,
      params.worldId ?? null,
      params.name.trim(),
      params.aliases?.length ? JSON.stringify(params.aliases) : null,
      params.role || null,
      params.bio?.trim() || null,
      params.gender || 'unknown',
      params.ageText?.trim() || null,
      params.appearance?.trim() || null,
      params.personality?.trim() || null,
      params.motivation?.trim() || null,
      finalAvatar,
      params.customFields ? JSON.stringify(params.customFields) : null,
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
    aliases_json: string | null;
    role: string | null;
    world_id: string | null;
    bio: string | null;
    gender: CharacterGender;
    age_text: string | null;
    appearance: string | null;
    personality: string | null;
    motivation: string | null;
    avatar_uri: string | null;
    graph_x: number | null;
    graph_y: number | null;
    custom_fields_json: string | null;
  }>
): Promise<void> {
  const db = getCurrentVault();
  const fields: string[] = [];
  const values: any[] = [];

  if (
    updates.avatar_uri &&
    updates.avatar_uri.startsWith('file://') === false &&
    !updates.avatar_uri.includes('avatars/')
  ) {
    try {
      const persisted = await persistAvatar(updates.avatar_uri, id);
      updates.avatar_uri = persisted;
    } catch {
      // giữ nguyên
    }
  }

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

/** Lưu vị trí node trên graph */
export async function updateCharacterGraphPosition(
  id: string,
  x: number,
  y: number
): Promise<void> {
  await updateCharacter(id, { graph_x: x, graph_y: y });
}

export async function deleteCharacter(id: string): Promise<void> {
  const db = getCurrentVault();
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
    `SELECT * FROM relationship_types WHERE story_id = ? ORDER BY label ASC`,
    [storyId]
  );
}

export async function createRelationshipType(params: {
  storyId: string;
  label: string;
  inverseLabel?: string | null;
  color?: string | null;
}): Promise<RelationshipType> {
  const db = getCurrentVault();
  const id = generateId();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO relationship_types (id, story_id, label, inverse_label, is_default, color, created_at)
     VALUES (?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      params.storyId,
      params.label.trim(),
      params.inverseLabel?.trim() || null,
      params.color || null,
      now,
    ]
  );

  const rt = await db.getFirstAsync<RelationshipType>(
    'SELECT * FROM relationship_types WHERE id = ?',
    [id]
  );
  if (!rt) throw new Error('Không thể tạo loại quan hệ');
  return rt;
}

export async function updateRelationshipType(
  id: string,
  updates: Partial<{ label: string; inverse_label: string | null; color: string | null }>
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
  values.push(id);
  await db.runAsync(
    `UPDATE relationship_types SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteRelationshipType(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync('DELETE FROM character_relationships WHERE relationship_type_id = ?', [id]);
  await db.runAsync('DELETE FROM relationship_types WHERE id = ?', [id]);
}

// ==================== Relationships ====================

export async function getRelationshipsByStory(storyId: string): Promise<CharacterRelationship[]> {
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

export async function findPairRelationships(
  storyId: string,
  charAId: string,
  charBId: string
): Promise<CharacterRelationship[]> {
  const db = getCurrentVault();
  return db.getAllAsync<CharacterRelationship>(
    `SELECT * FROM character_relationships
     WHERE story_id = ?
       AND ((from_character_id = ? AND to_character_id = ?)
         OR (from_character_id = ? AND to_character_id = ?))`,
    [storyId, charAId, charBId, charBId, charAId]
  );
}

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
  const pairGroupId = params.isBidirectional ? generateId() : null;
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const id1 = generateId();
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

    if (params.isBidirectional) {
      const id2 = generateId();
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
          params.relationshipTypeId,
          pairGroupId,
          params.note?.trim() || null,
          now,
          now,
        ]
      );
    }
  });
}

export async function addDirectedRelationship(params: {
  storyId: string;
  fromCharacterId: string;
  toCharacterId: string;
  relationshipTypeId: string;
  isBidirectional: boolean;
  /** true = fromCharacter giữ label; false = fromCharacter giữ inverse_label (lưu chiều ngược) */
  asPrimaryRole?: boolean;
  note?: string;
}): Promise<void> {
  if (params.fromCharacterId === params.toCharacterId) {
    throw new Error('Không thể tạo quan hệ với chính mình');
  }

  const db = getCurrentVault();
  const relType = await db.getFirstAsync<RelationshipType>(
    'SELECT * FROM relationship_types WHERE id = ?',
    [params.relationshipTypeId]
  );

  const existingPair = await findPairRelationships(
    params.storyId,
    params.fromCharacterId,
    params.toCharacterId
  );

  if (existingPair.some((r) => r.is_bidirectional === 1)) {
    throw new Error('Hai nhân vật đã có quan hệ 2 chiều. Hãy xóa quan hệ cũ trước.');
  }

  const hasInverse = Boolean(relType?.inverse_label?.trim());
  const asPrimary = params.asPrimaryRole ?? true;
  const now = new Date().toISOString();

  // Cặp có nhãn ngược (vd: Sư phụ <-> Đệ tử): lưu 1 chiều theo vai trò được chọn
  // để bên A hiện nhãn của A, bên B tự động hiển thị nhãn ngược của B.
  if (hasInverse && !params.isBidirectional) {
    const ownerFrom = asPrimary ? params.fromCharacterId : params.toCharacterId;
    const ownerTo = asPrimary ? params.toCharacterId : params.fromCharacterId;

    const duplicate = existingPair.find(
      (r) =>
        r.from_character_id === ownerFrom &&
        r.to_character_id === ownerTo &&
        r.relationship_type_id === params.relationshipTypeId
    );
    if (duplicate) return;

    await db.runAsync(
      `INSERT INTO character_relationships (
        id, story_id, from_character_id, to_character_id, relationship_type_id,
        is_bidirectional, pair_group_id, note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)`,
      [
        generateId(),
        params.storyId,
        ownerFrom,
        ownerTo,
        params.relationshipTypeId,
        params.note?.trim() || null,
        now,
        now,
      ]
    );
    return;
  }

  // Tránh tạo trùng quan hệ đơn phương cùng loại theo cùng chiều
  if (!params.isBidirectional) {
    const duplicate = existingPair.find(
      (r) =>
        r.from_character_id === params.fromCharacterId &&
        r.to_character_id === params.toCharacterId &&
        r.relationship_type_id === params.relationshipTypeId
    );
    if (duplicate) return;
  }

  await addRelationship({
    storyId: params.storyId,
    fromCharacterId: params.fromCharacterId,
    toCharacterId: params.toCharacterId,
    relationshipTypeId: params.relationshipTypeId,
    isBidirectional: params.isBidirectional,
    note: params.note,
  });
}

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