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
} from 'react-native';
import { useFocusEffect } from 'expo-router';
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
}

export default function ChaptersPanel({ storyId, onOpenReader }: Props) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [createVisible, setCreateVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');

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

  const handleCreate = async () => {
    if (!newTitle.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tiêu đề chương');
      return;
    }
    const ch = await createChapter({ storyId, title: newTitle.trim() });
    setCreateVisible(false);
    setNewTitle('');
    await load();
    setEditingChapter(ch);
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

  if (editingChapter) {
    return (
      <ChapterEditor
        chapter={editingChapter}
        characters={characters}
        onClose={() => {
          setEditingChapter(null);
          load();
        }}
        onSaved={load}
      />
    );
  }

  const statusLabel = (s: Chapter['status']) => {
    switch (s) {
      case 'draft': return 'Nháp';
      case 'editing': return 'Đang sửa';
      case 'completed': return 'Hoàn thành';
      default: return s;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Text style={styles.sectionTitle}>Chương ({chapters.length})</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setCreateVisible(true)}>
          <Text style={styles.addBtnText}>+ Thêm chương</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={chapters}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={
          <Text style={styles.empty}>Chưa có chương nào. Bấm + Thêm chương để bắt đầu viết.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => setEditingChapter(item)}
            onLongPress={() => handleDelete(item)}
          >
            <View style={styles.cardLeft}>
              <Text style={styles.chapterNum}>Ch. {item.chapter_number}</Text>
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.cardMeta}>
                {statusLabel(item.status)} • {item.word_count.toLocaleString()} chữ
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Create Modal */}
      <Modal visible={createVisible} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Thêm chương mới</Text>
            <TextInput
              style={styles.input}
              placeholder="Tiêu đề chương"
              placeholderTextColor="#64748b"
              value={newTitle}
              onChangeText={setNewTitle}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setCreateVisible(false);
                  setNewTitle('');
                }}
              >
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
                <Text style={styles.saveText}>Tạo & Viết</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },
  addBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  cardLeft: {
    width: 56,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  chapterNum: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  cardBody: { flex: 1, padding: 14, justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#f1f5f9' },
  cardMeta: { fontSize: 12, color: '#64748b', marginTop: 4 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40, paddingHorizontal: 20 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modal: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    width: '100%',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc', marginBottom: 16 },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#f1f5f9',
    fontSize: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalActions: { flexDirection: 'row', gap: 12 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelText: { color: '#e2e8f0', fontWeight: '600' },
  saveBtn: {
    flex: 1,
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: { color: '#fff', fontWeight: '700' },
});