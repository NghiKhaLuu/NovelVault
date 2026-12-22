/** Giá trị có thể là seed sẵn hoặc value tùy chỉnh từ taxonomy */
export type CharacterGender = string;

export interface Character {
  id: string;
  story_id: string;
  world_id: string | null;
  name: string;
  aliases_json: string | null;
  role: string | null;
  bio: string | null;
  details_json: string | null;
  gender: CharacterGender;
  age_text: string | null;
  appearance: string | null;
  personality: string | null;
  motivation: string | null;
  avatar_uri: string | null;
  graph_x: number | null;
  graph_y: number | null;
  custom_fields_json: string | null;
  created_at: string;
  updated_at: string;
}

export interface RelationshipType {
  id: string;
  story_id: string;
  label: string;
  inverse_label: string | null;
  is_default: number;
  color: string | null;
  created_at: string;
}

export interface CharacterRelationship {
  id: string;
  story_id: string;
  from_character_id: string;
  to_character_id: string;
  relationship_type_id: string;
  is_bidirectional: number;
  pair_group_id: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

/** Fallback khi taxonomy chưa load — không còn là nguồn sự thật duy nhất */
export const CHARACTER_ROLES: { value: string; label: string }[] = [
  { value: 'protagonist', label: 'Nhân vật chính' },
  { value: 'antagonist', label: 'Đối kháng' },
  { value: 'supporting', label: 'Phụ' },
  { value: 'mentor', label: 'Chỉ dẫn / Cố vấn' },
  { value: 'love_interest', label: 'Tình cảm' },
  { value: 'side', label: 'Xuất hiện thoáng' },
  { value: 'other', label: 'Khác' },
];

export const GENDER_OPTIONS: { value: string; label: string }[] = [
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
  { value: 'other', label: 'Khác' },
  { value: 'unknown', label: 'Chưa rõ' },
];

export const GENDER_AVATAR_COLORS: Record<string, string> = {
  male: '#3b82f6',
  female: '#ec4899',
  other: '#8b5cf6',
  unknown: '#64748b',
};