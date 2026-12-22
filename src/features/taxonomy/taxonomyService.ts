import { generateId } from '../../core/id';
import { getCurrentVault } from '../../core/db/vaultManager';
import { DEFAULT_TAXONOMY_SEEDS } from '../../core/db/schema';

export type TaxonomyKind = 'gender' | 'genre' | 'character_role' | string;

export interface TaxonomyItem {
  id: string;
  story_id: string | null;
  kind: string;
  label: string;
  value: string;
  sort_order: number;
  is_hidden: number;
  is_default: number;
  created_at: string;
  updated_at: string;
}

function slugify(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40) || `opt_${Date.now()}`;
}

/** Đảm bảo có seed mặc định (global, story_id = null) nếu kind còn trống */
export async function ensureTaxonomySeeded(kind: TaxonomyKind): Promise<void> {
  const db = getCurrentVault();
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM taxonomies WHERE kind = ? AND story_id IS NULL`,
    [kind]
  );
  if ((row?.c ?? 0) > 0) return;

  const seeds = DEFAULT_TAXONOMY_SEEDS.filter((s) => s.kind === kind);
  const now = new Date().toISOString();
  let order = 0;
  for (const s of seeds) {
    await db.runAsync(
      `INSERT INTO taxonomies (
        id, story_id, kind, label, value, sort_order, is_hidden, is_default, created_at, updated_at
      ) VALUES (?, NULL, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        generateId(),
        kind,
        s.label,
        s.value,
        order++,
        s.is_default ? 1 : 0,
        now,
        now,
      ]
    );
  }
}

export async function listTaxonomies(
  kind: TaxonomyKind,
  opts?: { includeHidden?: boolean; storyId?: string | null }
): Promise<TaxonomyItem[]> {
  await ensureTaxonomySeeded(kind);
  const db = getCurrentVault();
  const includeHidden = opts?.includeHidden ?? false;

  // Global (story_id IS NULL). Có thể mở rộng merge theo story sau.
  if (includeHidden) {
    return db.getAllAsync<TaxonomyItem>(
      `SELECT * FROM taxonomies WHERE kind = ? AND story_id IS NULL
       ORDER BY sort_order ASC, label COLLATE NOCASE ASC`,
      [kind]
    );
  }
  return db.getAllAsync<TaxonomyItem>(
    `SELECT * FROM taxonomies WHERE kind = ? AND story_id IS NULL AND is_hidden = 0
     ORDER BY sort_order ASC, label COLLATE NOCASE ASC`,
    [kind]
  );
}

export async function createTaxonomy(params: {
  kind: TaxonomyKind;
  label: string;
  value?: string;
  storyId?: string | null;
  isDefault?: boolean;
}): Promise<TaxonomyItem> {
  const db = getCurrentVault();
  const label = params.label.trim();
  if (!label) throw new Error('Nhãn không được để trống');

  const value = (params.value?.trim() || slugify(label)).slice(0, 64);
  const id = generateId();
  const now = new Date().toISOString();

  const max = await db.getFirstAsync<{ m: number }>(
    `SELECT MAX(sort_order) as m FROM taxonomies WHERE kind = ? AND story_id IS NULL`,
    [params.kind]
  );

  if (params.isDefault) {
    await db.runAsync(
      `UPDATE taxonomies SET is_default = 0 WHERE kind = ? AND story_id IS NULL`,
      [params.kind]
    );
  }

  await db.runAsync(
    `INSERT INTO taxonomies (
      id, story_id, kind, label, value, sort_order, is_hidden, is_default, created_at, updated_at
    ) VALUES (?, NULL, ?, ?, ?, ?, 0, ?, ?, ?)`,
    [
      id,
      params.kind,
      label,
      value,
      (max?.m ?? -1) + 1,
      params.isDefault ? 1 : 0,
      now,
      now,
    ]
  );

  const row = await db.getFirstAsync<TaxonomyItem>(
    `SELECT * FROM taxonomies WHERE id = ?`,
    [id]
  );
  if (!row) throw new Error('Không thể tạo tùy chọn');
  return row;
}

export async function updateTaxonomy(
  id: string,
  updates: Partial<{
    label: string;
    value: string;
    sort_order: number;
    is_hidden: number;
    is_default: number;
  }>
): Promise<void> {
  const db = getCurrentVault();
  const existing = await db.getFirstAsync<TaxonomyItem>(
    `SELECT * FROM taxonomies WHERE id = ?`,
    [id]
  );
  if (!existing) throw new Error('Không tìm thấy tùy chọn');

  if (updates.is_default === 1) {
    await db.runAsync(
      `UPDATE taxonomies SET is_default = 0 WHERE kind = ? AND story_id IS NULL AND id != ?`,
      [existing.kind, id]
    );
  }

  const fields: string[] = [];
  const values: any[] = [];
  Object.entries(updates).forEach(([k, v]) => {
    if (v !== undefined) {
      fields.push(`${k} = ?`);
      values.push(typeof v === 'string' ? v.trim() : v);
    }
  });
  if (!fields.length) return;

  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  await db.runAsync(
    `UPDATE taxonomies SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteTaxonomy(id: string): Promise<void> {
  const db = getCurrentVault();
  await db.runAsync(`DELETE FROM taxonomies WHERE id = ?`, [id]);
}

export async function hideTaxonomy(id: string, hidden = true): Promise<void> {
  await updateTaxonomy(id, { is_hidden: hidden ? 1 : 0 });
}