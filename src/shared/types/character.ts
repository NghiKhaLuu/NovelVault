export interface Character {
  id: string;
  story_id: string;
  world_id: string | null;
  name: string;
  aliases_json: string | null;
  role: string | null;
  bio: string | null;
  details_json: string | null;
  created_at: string;
  updated_at: string;
}

export interface RelationshipType {
  id: string;
  story_id: string;
  label: string;
  inverse_label: string | null;
  is_default: number;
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

export type CharacterRole =
  | 'protagonist'
  | 'antagonist'
  | 'supporting'
  | 'mentor'
  | 'love_interest'
  | 'side'
  | 'other';

export const CHARACTER_ROLES: { value: CharacterRole; label: string }[] = [
  { value: 'protagonist', label: 'Nhân vật chính' },
  { value: 'antagonist', label: 'Phản diện' },
  { value: 'supporting', label: 'Phụ' },
  { value: 'mentor', label: 'Sư phụ / Chỉ dẫn' },
  { value: 'love_interest', label: 'Tình cảm' },
  { value: 'side', label: 'Phụ xuất hiện' },
  { value: 'other', label: 'Khác' },
];