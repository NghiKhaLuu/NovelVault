import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ThemeMode,
  AccentColor,
  ACCENT_MAP,
  darkColors,
  lightColors,
  AppColors,
} from './colors';

const STORAGE_KEY = 'novelvault_theme_v1';

interface ThemeSettings {
  mode: ThemeMode;
  accent: AccentColor;
  uiFontSize: number;      // 14–18
  editorFontSize: number;  // 14–22
  lineHeight: number;      // 1.4–1.9
  fontFamily: 'sans' | 'serif' | 'mono';
}

interface ThemeContextValue {
  settings: ThemeSettings;
  colors: AppColors;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentColor) => void;
  setUiFontSize: (size: number) => void;
  setEditorFontSize: (size: number) => void;
  setLineHeight: (lh: number) => void;
  setFontFamily: (f: ThemeSettings['fontFamily']) => void;
}

const DEFAULT: ThemeSettings = {
  mode: 'dark',
  accent: 'blue',
  uiFontSize: 15,
  editorFontSize: 16,
  lineHeight: 1.65,
  fontFamily: 'sans',
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [settings, setSettings] = useState<ThemeSettings>(DEFAULT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          setSettings({ ...DEFAULT, ...JSON.parse(raw) });
        }
      } catch {}
      setReady(true);
    })();
  }, []);

  const persist = useCallback(async (next: ThemeSettings) => {
    setSettings(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const isDark =
    settings.mode === 'dark' ||
    (settings.mode === 'system' && systemScheme !== 'light');

  const base = isDark ? darkColors : lightColors;
  const accent = ACCENT_MAP[settings.accent];

  const colors: AppColors = {
    ...base,
    primary: accent.main,
    primarySoft: accent.soft,
  };

  if (!ready) return null;

  return (
    <ThemeContext.Provider
      value={{
        settings,
        colors,
        isDark,
        setMode: (mode) => persist({ ...settings, mode }),
        setAccent: (accent) => persist({ ...settings, accent }),
        setUiFontSize: (uiFontSize) => persist({ ...settings, uiFontSize }),
        setEditorFontSize: (editorFontSize) => persist({ ...settings, editorFontSize }),
        setLineHeight: (lineHeight) => persist({ ...settings, lineHeight }),
        setFontFamily: (fontFamily) => persist({ ...settings, fontFamily }),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}