import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  TextInput,
  Modal,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getChaptersByStory,
  createChapter,
  deleteChapter,
  Chapter,
} from './chapterService';
import { getCharactersByStory } from '../characters/characterService';
import { Character } from '../../shared/types/character';
import ChapterEditor from './ChapterEditor';

interface Props {
  storyId: string;
  onOpenReader?: (chapterId: string) => void;
  onOpenCompanion?: (context?: { chapterId: string; chapterTitle: string; excerpt?: string }) => void;
}

const STATUS_META: Record<Chapter['status'], { label: string; bg: string; fg: string }> = {
  draft: { label: 'Nháp', bg: '#334155', fg: '#cbd5e1' },
  editing: { label: 'Đang sửa', bg: '#1e3a8a', fg: '#93c5fd' },
  completed: { label: 'Hoàn thành', bg: '#064e3b', fg: '#6ee7b7' },
};

export default function ChaptersPanel({ storyId, onOpenCompanion }: Props) {
  const insets = useSafeAreaInsets();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [createVisible, setCreateVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const [chs, chars] = await Promise.all([
      getChaptersByStory(storyId),
      getCharactersByStory(storyId),
    ]);
    setChapters(chs);
    setCharacters(chars);
  }, [storyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const closeCreateModal = () => {
    setCreateVisible(false);
    setNewTitle('');
  };

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const trimmed = newTitle.trim();
      const titleToUse = trimmed || `Chương ${chapters.length + 1}`;
      const ch = await createChapter({ storyId, title: titleToUse });
      closeCreateModal();
      await load();
      setEditingChapter(ch);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể tạo chương mới');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = (ch: Chapter) => {
    Alert.alert('Xóa chương', `Xóa “${ch.title}”?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          await deleteChapter(ch.id);
          await load();
        },
      },
    ]);
  };

  const totalWords = chapters.reduce((sum, c) => sum + (c.word_count || 0), 0);

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <View>
          <Text style={styles.sectionTitle}>Bản thảo ({chapters.length} chương)</Text>
          <Text style={styles.sectionSub}>{totalWords.toLocaleString()} chữ tổng</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setCreateVisible(true)}>
          <Text style={styles.addBtnText}>+ Chương mới</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={chapters}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 24 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Chưa có chương nào</Text>
            <Text style={styles.empty}>Tạo chương đầu tiên để bắt đầu soạn thảo như tài liệu.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const st = STATUS_META[item.status] ?? STATUS_META.draft;
          return (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.82}
              onPress={() => setEditingChapter(item)}
              onLongPress={() => handleDelete(item)}
            >
              <View style={styles.cardLeft}>
                <Text style={styles.chapterNumLabel}>CH</Text>
                <Text style={styles.chapterNumValue}>{item.chapter_number}</Text>
              </View>
              <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.badgeText, { color: st.fg }]}>{st.label}</Text>
                  </View>
                </View>
                <Text style={styles.cardMeta}>
                  {item.word_count.toLocaleString()} chữ • ~{Math.max(1, Math.ceil((item.word_count || 0) / 250))} phút đọc
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal
        visible={!!editingChapter}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => {
          setEditingChapter(null);
          load();
        }}
      >
        {editingChapter && (
          <ChapterEditor
            chapter={editingChapter}
            characters={characters}
            onClose={() => {
              setEditingChapter(null);
              load();
            }}
            onSaved={load}
            onOpenCompanion={
              onOpenCompanion
                ? (excerpt) =>
                    onOpenCompanion({
                      chapterId: editingChapter.id,
                      chapterTitle: editingChapter.title,
                      excerpt,
                    })
                : undefined
            }
          />
        )}
      </Modal>

      <Modal
        visible={createVisible}
        transparent
        animationType="slide"
        onRequestClose={closeCreateModal}
      >
        <KeyboardAvoidingView
          style={[styles.overlay, { paddingTop: insets.top + 24 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <Text style={styles.sheetKicker}>CHƯƠNG #{chapters.length + 1}</Text>
            <Text style={styles.modalTitle}>Tạo chương mới</Text>
            <TextInput
              style={styles.input}
              placeholder={`Ví dụ: Chương ${chapters.length + 1} — Gặp lại`}
              placeholderTextColor="#64748b"
              value={newTitle}
              onChangeText={setNewTitle}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCreate}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeCreateModal}
                disabled={creating}
              >
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, creating && { opacity: 0.7 }]}
                onPress={handleCreate}
                disabled={creating}
              >
                <Text style={styles.saveText}>
                  {creating ? 'Đang tạo...' : 'Mở trình soạn thảo'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },
  sectionSub: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  addBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  cardLeft: {
    width: 58,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRightWidth: 1,
    borderRightColor: '#334155',
  },
  chapterNumLabel: { color: '#64748b', fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  chapterNumValue: { color: '#e2e8f0', fontSize: 17, fontWeight: '800', marginTop: 1 },
  cardBody: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'center' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#f1f5f9' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  cardMeta: { fontSize: 12, color: '#94a3b8', marginTop: 5 },
  emptyBox: { alignItems: 'center', marginTop: 48, paddingHorizontal: 24 },
  emptyTitle: { color: '#e2e8f0', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  empty: { color: '#64748b', textAlign: 'center', fontSize: 13, lineHeight: 19 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderColor: '#334155',
  },
  sheetKicker: { color: '#60a5fa', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  modalTitle: { fontSize: 19, fontWeight: '700', color: '#f8fafc', marginTop: 2, marginBottom: 14 },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: '#f1f5f9',
    fontSize: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  modalActions: { flexDirection: 'row', gap: 12 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelText: { color: '#e2e8f0', fontWeight: '600' },
  saveBtn: {
    flex: 1.4,
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: { color: '#fff', fontWeight: '700' },
});