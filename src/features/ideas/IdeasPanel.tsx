import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getIdeasByStory,
  createIdea,
  updateIdea,
  deleteIdea,
} from './ideaService';
import { StoryIdea, IDEA_STATUSES } from '../../shared/types/story';
import { IdeaStatus } from '../../shared/types';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

interface Props {
  storyId: string;
}

export default function IdeasPanel({ storyId }: Props) {
  const insets = useSafeAreaInsets();
  const [ideas, setIdeas] = useState<StoryIdea[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<IdeaStatus>('new');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const list = await getIdeasByStory(storyId);
    setIdeas(list);
  }, [storyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setStatus('new');
    setTagsText('');
    setModalVisible(true);
  };

  const openEdit = (idea: StoryIdea) => {
    setEditingId(idea.id);
    setTitle(idea.title || '');
    setContent(idea.content);
    setStatus(idea.status);
    try {
      const tags = idea.tags_json ? JSON.parse(idea.tags_json) : [];
      setTagsText(Array.isArray(tags) ? tags.join(', ') : '');
    } catch {
      setTagsText('');
    }
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (saving) return;
    if (!content.trim()) {
      Alert.alert('Lỗi', 'Nội dung ý tưởng không được để trống');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (editingId) {
        await updateIdea(editingId, {
          title: title.trim() || undefined,
          content: content.trim(),
          status,
          tags_json: JSON.stringify(tags),
        });
      } else {
        await createIdea({
          storyId,
          title: title.trim() || undefined,
          content: content.trim(),
          status,
          tags,
        });
      }

      setModalVisible(false);
      await load();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu ý tưởng');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Xóa ý tưởng', 'Bạn có chắc muốn xóa?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          await deleteIdea(id);
          await load();
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: StoryIdea }) => {
    const st = IDEA_STATUSES.find((s) => s.value === item.status);
    let tags: string[] = [];
    try {
      tags = item.tags_json ? JSON.parse(item.tags_json) : [];
    } catch {}

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => openEdit(item)}
        onLongPress={() => handleDelete(item.id)}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.badge, { backgroundColor: st?.color || '#64748b' }]}>
            <Text style={styles.badgeText}>{st?.label || item.status}</Text>
          </View>
        </View>
        {item.title ? <Text style={styles.cardTitle}>{item.title}</Text> : null}
        <Text style={styles.cardContent} numberOfLines={3}>
          {item.content}
        </Text>
        {tags.length > 0 && (
          <Text style={styles.tags}>{tags.map((t) => `#${t}`).join('  ')}</Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Text style={styles.sectionTitle}>Ý tưởng truyện</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
          <Text style={styles.addBtnText}>+ Thêm</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={ideas}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        ListEmptyComponent={
          <Text style={styles.empty}>Chưa có ý tưởng nào. Bấm + Thêm để ghi lại.</Text>
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[styles.modalOverlay, { paddingTop: insets.top + 24 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.modal,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}
          >
            <KeyboardSafeForm
              manageKeyboardInset={false}
              extraBottomSpace={12}
              autoScrollOnShow={false}
            >
              <Text style={styles.modalTitle}>
                {editingId ? 'Sửa ý tưởng' : 'Thêm ý tưởng mới'}
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Tiêu đề (tùy chọn)"
                placeholderTextColor="#64748b"
                value={title}
                onChangeText={setTitle}
              />
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Nội dung ý tưởng..."
                placeholderTextColor="#64748b"
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
              />
              <TextInput
                style={styles.input}
                placeholder="Tags (cách nhau bởi dấu phẩy)"
                placeholderTextColor="#64748b"
                value={tagsText}
                onChangeText={setTagsText}
              />

              <View style={styles.statusRow}>
                {IDEA_STATUSES.map((s) => (
                  <TouchableOpacity
                    key={s.value}
                    style={[
                      styles.statusChip,
                      status === s.value && { backgroundColor: s.color },
                    ]}
                    onPress={() => setStatus(s.value)}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        status === s.value && { color: '#fff' },
                      ]}
                    >
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                  disabled={saving}
                >
                  <Text style={styles.cancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  <Text style={styles.saveText}>{saving ? 'Đang lưu...' : 'Lưu'}</Text>
                </TouchableOpacity>
              </View>
            </KeyboardSafeForm>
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
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },
  addBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', marginBottom: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#f1f5f9', marginBottom: 4 },
  cardContent: { fontSize: 14, color: '#cbd5e1', lineHeight: 20 },
  tags: { fontSize: 12, color: '#60a5fa', marginTop: 8 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modal: {
    flexShrink: 1,
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc', marginBottom: 16 },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#f1f5f9',
    fontSize: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#334155',
  },
  statusChipText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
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