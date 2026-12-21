import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  TextInput,
  Modal,
  Alert,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getNotes,
  createNote,
  deleteNote,
  toggleNoteDone,
  Note,
} from './noteService';
import { useTheme } from '../../core/theme/ThemeContext';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

export default function NotesPanel({ storyId }: { storyId: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Note[]>([]);
  const [visible, setVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isTodo, setIsTodo] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setItems(await getNotes(storyId));
  }, [storyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const closeModal = () => {
    setVisible(false);
    setTitle('');
    setContent('');
    setIsTodo(false);
  };

  const handleCreate = async () => {
    if (saving) return;
    const trimmedContent = content.trim();
    if (!trimmedContent) {
      Alert.alert('Lỗi', 'Vui lòng nhập nội dung ghi chú');
      return;
    }

    setSaving(true);
    try {
      await createNote({
        storyId,
        title: title.trim(),
        content: trimmedContent,
        isTodo,
      });
      closeModal();
      await load();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu ghi chú');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.toolbar}>
        <Text style={[styles.title, { color: colors.text }]}>Ghi chú & Việc cần làm</Text>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => setVisible(true)}
        >
          <Text style={styles.addText}>+ Thêm</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
        ListEmptyComponent={
          <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 40 }}>
            Chưa có ghi chú nào
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            onLongPress={() => {
              Alert.alert('Xóa ghi chú', item.title || 'Ghi chú', [
                { text: 'Hủy', style: 'cancel' },
                {
                  text: 'Xóa',
                  style: 'destructive',
                  onPress: async () => {
                    await deleteNote(item.id);
                    await load();
                  },
                },
              ]);
            }}
          >
            <View style={styles.cardHeader}>
              {item.is_todo === 1 && (
                <TouchableOpacity
                  onPress={async () => {
                    await toggleNoteDone(item.id, item.is_done !== 1);
                    await load();
                  }}
                  style={[
                    styles.checkbox,
                    { borderColor: colors.primary },
                    item.is_done === 1 && { backgroundColor: colors.primary },
                  ]}
                >
                  {item.is_done === 1 && <Text style={{ color: '#fff', fontSize: 12 }}>✓</Text>}
                </TouchableOpacity>
              )}
              <Text
                style={[
                  styles.cardTitle,
                  { color: colors.text, flex: 1 },
                  item.is_done === 1 && {
                    textDecorationLine: 'line-through',
                    color: colors.textMuted,
                  },
                ]}
              >
                {item.title || item.content.slice(0, 40)}
              </Text>
              {item.is_todo === 1 && (
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>TODO</Text>
              )}
            </View>
            {item.title ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={3}>
                {item.content}
              </Text>
            ) : null}
          </TouchableOpacity>
        )}
      />

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={[styles.overlay, { paddingTop: insets.top + 24 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.modal,
              {
                backgroundColor: colors.card,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
          >
            <KeyboardSafeForm
              manageKeyboardInset={false}
              extraBottomSpace={12}
              autoScrollOnShow={false}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>Thêm ghi chú</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Tiêu đề (tùy chọn)"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.border,
                    minHeight: 100,
                  },
                ]}
                placeholder="Nội dung *"
                placeholderTextColor={colors.textMuted}
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
              />
              <View style={styles.switchRow}>
                <Text style={{ color: colors.text }}>Là việc cần làm (Todo)</Text>
                <Switch
                  value={isTodo}
                  onValueChange={setIsTodo}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: colors.border }]}
                  onPress={closeModal}
                  disabled={saving}
                >
                  <Text style={{ color: colors.text }}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.btn,
                    { backgroundColor: colors.primary },
                    saving && { opacity: 0.7 },
                  ]}
                  onPress={handleCreate}
                  disabled={saving}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>
                    {saving ? 'Đang lưu...' : 'Lưu'}
                  </Text>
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
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  addBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  addText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: { padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: {
    flexShrink: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  input: { borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  btn: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
});