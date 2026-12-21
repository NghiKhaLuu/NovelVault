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
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getGlossaryEntries,
  createGlossaryEntry,
  deleteGlossaryEntry,
  GlossaryEntry,
  GlossaryCategory,
} from './glossaryService';
import { useTheme } from '../../core/theme/ThemeContext';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

const CATEGORIES: { value: GlossaryCategory; label: string }[] = [
  { value: 'term', label: 'Thuật ngữ' },
  { value: 'item', label: 'Vật phẩm' },
  { value: 'organization', label: 'Tổ chức' },
  { value: 'other', label: 'Khác' },
];

export default function GlossaryPanel({ storyId }: { storyId: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<GlossaryEntry[]>([]);
  const [visible, setVisible] = useState(false);
  const [term, setTerm] = useState('');
  const [definition, setDefinition] = useState('');
  const [category, setCategory] = useState<GlossaryCategory>('term');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setItems(await getGlossaryEntries(storyId));
  }, [storyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const closeModal = () => {
    setVisible(false);
    setTerm('');
    setDefinition('');
    setCategory('term');
  };

  const handleCreate = async () => {
    if (saving) return;
    const trimmedTerm = term.trim();
    if (!trimmedTerm) {
      Alert.alert('Lỗi', 'Vui lòng nhập tên hoặc thuật ngữ');
      return;
    }
    setSaving(true);
    try {
      await createGlossaryEntry({
        storyId,
        term: trimmedTerm,
        definition: definition.trim(),
        category,
      });
      closeModal();
      await load();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu mục');
    } finally {
      setSaving(false);
    }
  };

  const catLabel = (c: string | null) =>
    CATEGORIES.find((x) => x.value === c)?.label || c || 'Khác';

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.toolbar}>
        <Text style={[styles.title, { color: colors.text }]}>Thuật ngữ / Lore</Text>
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
            Chưa có mục nào
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            onLongPress={() => {
              Alert.alert('Xóa', item.term, [
                { text: 'Hủy', style: 'cancel' },
                {
                  text: 'Xóa',
                  style: 'destructive',
                  onPress: async () => {
                    await deleteGlossaryEntry(item.id);
                    await load();
                  },
                },
              ]);
            }}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{item.term}</Text>
              <View style={[styles.badge, { backgroundColor: colors.border }]}>
                <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                  {catLabel(item.category)}
                </Text>
              </View>
            </View>
            {item.definition ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={3}>
                {item.definition}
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
              <Text style={[styles.modalTitle, { color: colors.text }]}>Thêm mục</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Tên / Thuật ngữ"
                placeholderTextColor={colors.textMuted}
                value={term}
                onChangeText={setTerm}
                autoFocus
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={{ marginBottom: 12 }}
              >
                {CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c.value}
                    style={[
                      styles.chip,
                      { borderColor: colors.border, backgroundColor: colors.background },
                      category === c.value && {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                      },
                    ]}
                    onPress={() => setCategory(c.value)}
                  >
                    <Text
                      style={{
                        color: category === c.value ? '#fff' : colors.textSecondary,
                        fontSize: 13,
                      }}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.border,
                    minHeight: 90,
                  },
                ]}
                placeholder="Định nghĩa / Mô tả"
                placeholderTextColor={colors.textMuted}
                value={definition}
                onChangeText={setDefinition}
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
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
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
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, marginRight: 8, borderWidth: 1 },
  btn: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
});