import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import * as Speech from 'expo-speech';
import { getChapterById, getBookSettings, updateBookSettings, Chapter } from '../chapters/chapterService';

interface Props {
  chapterId: string;
  onClose: () => void;
}

const THEMES = {
  light: { bg: '#f8fafc', text: '#0f172a', meta: '#64748b' },
  sepia: { bg: '#f5e9d4', text: '#3b2f1e', meta: '#8b7355' },
  dark: { bg: '#0f172a', text: '#e2e8f0', meta: '#64748b' },
};

export default function ReaderScreen({ chapterId, onClose }: Props) {
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [theme, setTheme] = useState<'light' | 'sepia' | 'dark'>('dark');
  const [fontSize, setFontSize] = useState(18);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    (async () => {
      const ch = await getChapterById(chapterId);
      setChapter(ch);
      if (ch) {
        const settings = await getBookSettings(ch.story_id);
        setTheme(settings.reader_theme || 'dark');
        setFontSize(settings.reader_font_size || 18);
      }
    })();
  }, [chapterId]);

  const changeTheme = async (t: 'light' | 'sepia' | 'dark') => {
    setTheme(t);
    if (chapter) {
      await updateBookSettings(chapter.story_id, { reader_theme: t });
    }
  };

  const changeFontSize = async (delta: number) => {
    const next = Math.max(14, Math.min(28, fontSize + delta));
    setFontSize(next);
    if (chapter) {
      await updateBookSettings(chapter.story_id, { reader_font_size: next });
    }
  };

  const toggleSpeech = () => {
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
    } else if (chapter?.content) {
      setSpeaking(true);
      Speech.speak(chapter.content, {
        language: 'vi-VN',
        onDone: () => setSpeaking(false),
        onStopped: () => setSpeaking(false),
        onError: () => setSpeaking(false),
      });
    }
  };

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  if (!chapter) {
    return (
      <View style={[styles.container, { backgroundColor: THEMES.dark.bg }]}>
        <Text style={{ color: '#94a3b8', textAlign: 'center', marginTop: 40 }}>
          Đang tải...
        </Text>
      </View>
    );
  }

  const colors = THEMES[theme];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.toolbar}>
        <TouchableOpacity onPress={onClose}>
          <Text style={[styles.toolBtn, { color: colors.meta }]}>← Đóng</Text>
        </TouchableOpacity>
        <View style={styles.toolRight}>
          <TouchableOpacity onPress={() => changeFontSize(-1)}>
            <Text style={[styles.toolBtn, { color: colors.meta }]}>A-</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => changeFontSize(1)}>
            <Text style={[styles.toolBtn, { color: colors.meta }]}>A+</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => changeTheme('light')}>
            <Text style={[styles.toolBtn, { color: colors.meta }]}>Aa</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => changeTheme('sepia')}>
            <Text style={[styles.toolBtn, { color: colors.meta }]}>Se</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => changeTheme('dark')}>
            <Text style={[styles.toolBtn, { color: colors.meta }]}>Mo</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleSpeech}>
            <Text style={[styles.toolBtn, { color: speaking ? '#3b82f6' : colors.meta }]}>
              {speaking ? '⏹' : '🔊'}
            </Text>
          </TouchableOpacity>
          
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text, fontSize: fontSize + 4 }]}>
          {chapter.title}
        </Text>
        <Text style={[styles.meta, { color: colors.meta }]}>
          Chương {chapter.chapter_number} • {chapter.word_count.toLocaleString()} chữ
        </Text>
        <Text style={[styles.body, { color: colors.text, fontSize, lineHeight: fontSize * 1.7 }]}>
          {chapter.content || '(Chưa có nội dung)'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toolBtn: { fontSize: 15, fontWeight: '600', paddingHorizontal: 6 },
  toolRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  content: { padding: 20, paddingBottom: 60 },
  title: { fontWeight: '800', marginBottom: 8 },
  meta: { fontSize: 13, marginBottom: 20 },
  body: { letterSpacing: 0.2 },
});