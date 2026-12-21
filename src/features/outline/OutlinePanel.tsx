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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getOutlineItems, createOutlineItem, deleteOutlineItem, OutlineItem } from './outlineService';
import { useTheme } from '../../core/theme/ThemeContext';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

export default function OutlinePanel({ storyId }: { storyId: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<OutlineItem[]>([]);
  const [visible, setVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setItems(await getOutlineItems(storyId));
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
  };

  const handleCreate = async () => {
    if (saving) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      Alert.alert('Lỗi', 'Vui lòng nhập tiêu đề dàn ý');
      return;
    }

    setSaving(true);
    try {
      await createOutlineItem({
        storyId,
        title: trimmedTitle,
        content: content.trim(),
      });
      closeModal();
      await load();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu mục dàn ý');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.toolbar}>
        <Text style={[styles.title, { color: colors.text }]}>Dàn ý / Mạch truyện</Text>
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
            Chưa có dàn ý nào
          </Text>
        }
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            onLongPress={() => {
              Alert.alert('Xóa mục dàn ý', item.title, [
                { text: 'Hủy', style: 'cancel' },
                {
                  text: 'Xóa',
                  style: 'destructive',
                  onPress: async () => {
                    await deleteOutlineItem(item.id);
                    await load();
                  },
                },
              ]);
            }}
          >
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
              #{index + 1} · {item.status || 'planned'}
            </Text>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
            {item.content ? (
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
              <Text style={[styles.modalTitle, { color: colors.text }]}>Thêm mục dàn ý</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Tiêu đề (vd: Arc 1, Cao trào...)"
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
                placeholder="Nội dung / Ghi chú"
                placeholderTextColor={colors.textMuted}
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
              />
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
  cardTitle: { fontSize: 15, fontWeight: '700', marginTop: 4, marginBottom: 4 },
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
  btn: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
});