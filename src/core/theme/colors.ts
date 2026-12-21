export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor = 'blue' | 'emerald' | 'violet' | 'rose' | 'amber';

export const ACCENT_MAP = {
  blue: { main: '#3b82f6', soft: '#1d4ed8' },
  emerald: { main: '#10b981', soft: '#047857' },
  violet: { main: '#8b5cf6', soft: '#6d28d9' },
  rose: { main: '#f43f5e', soft: '#be123c' },
  amber: { main: '#f59e0b', soft: '#b45309' },
} as const;

export const darkColors = {
  background: '#0f172a',
  card: '#1e293b',
  border: '#334155',
  text: '#f1f5f9',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',
  danger: '#f87171',
};

export const lightColors = {
  background: '#f8fafc',
  card: '#ffffff',
  border: '#e2e8f0',
  text: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#94a3b8',
  danger: '#dc2626',
};

export type AppColors = typeof darkColors & { primary: string; primarySoft: string };