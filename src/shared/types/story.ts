

import { CoverConfig, StoryStatus, IdeaStatus } from './index';
export type { CoverConfig } from './index';
export interface Story {
  id: string;
  title: string;
  description: string | null;
  genre: string | null;
  status: StoryStatus;
  cover_uri: string | null;
  cover_config_json: string | null;
  word_count_cache: number;
  chapter_count_cache: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface StoryIdea {
  id: string;
  story_id: string;
  title: string | null;
  content: string;
  tags_json: string | null;
  status: IdeaStatus;
  created_at: string;
  updated_at: string;
}

export interface World {
  id: string;
  story_id: string;
  name: string;
  description: string | null;
  details_json: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WorldDetails {
  powerSystem?: string;
  rules?: string;
  factions?: string;
  locations?: string;
  notes?: string;
}

export const GENRES = [
  'Tiên hiệp',
  'Kiếm hiệp',
  'Huyền huyễn',
  'Đô thị',
  'Khoa huyễn',
  'Lịch sử',
  'Ngôn tình',
  'Trinh thám',
  'Khác',
] as const;

export const STORY_STATUSES: { value: StoryStatus; label: string }[] = [
  { value: 'draft', label: 'Nháp' },
  { value: 'ongoing', label: 'Đang viết' },
  { value: 'completed', label: 'Hoàn thành' },
  { value: 'hiatus', label: 'Tạm dừng' },
];

export const IDEA_STATUSES: { value: IdeaStatus; label: string; color: string }[] = [
  { value: 'new', label: 'Ý tưởng mới', color: '#3b82f6' },
  { value: 'in_progress', label: 'Đang triển khai', color: '#f59e0b' },
  { value: 'used', label: 'Đã dùng', color: '#22c55e' },
];