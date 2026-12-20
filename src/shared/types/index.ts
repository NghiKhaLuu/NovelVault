export type StoryStatus = 'draft' | 'ongoing' | 'completed' | 'hiatus';
export type IdeaStatus = 'new' | 'in_progress' | 'used';
export type ChapterStatus = 'draft' | 'editing' | 'completed';
export type ReaderTheme = 'light' | 'sepia' | 'dark';

export interface CoverConfig {
  titleX: number;
  titleY: number;
  titleScale: number;
  titleColor: string;
  authorX: number;
  authorY: number;
  authorScale: number;
  authorColor: string;
  imageScale: number;
  imageOffsetX: number;
  imageOffsetY: number;
}

export interface LocalSession {
  userId: string;
  email: string;
  displayName: string;
  accessToken?: string | null;
  isOfflineAccount: boolean;
}

export interface AuthState {
  isLoading: boolean;
  isAuthenticated: boolean;
  session: LocalSession | null;
  needsAppLock: boolean;
  isUnlocked: boolean;
}