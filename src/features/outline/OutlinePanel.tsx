import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, TextInput, Modal, Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getOutlineItems, createOutlineItem, deleteOutlineItem, OutlineItem } from './outlineService';
import { useTheme } from '../../core/theme/ThemeContext';

export default function OutlinePanel({ storyId }: { storyId: string }) {
  const { colors } = useTheme();
  const [items, setItems] = useState<OutlineItem[]>([]);
  const [visible, setVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const load = useCallback(async () => {
    setItems(await getOutlineItems(storyId));
  }, [storyId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleCreate = async () => {
    if (!title.trim()) return;
    await createOutlineItem({ storyId, title, content });
    setVisible(false);
    setTitle('');
    setContent('');
    load();
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.toolbar}>
        <Text style={[styles.title, { color: colors.text }]}>Dàn ý / Mạch truyện</Text>
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={() => setVisible(true)}>
          <Text style={styles.addText}>+ Thêm</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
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
                { text: 'Xóa', style: 'destructive', onPress: async () => { await deleteOutlineItem(item.id); load(); } },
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

      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={[styles.modal, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Thêm mục dàn ý</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              placeholder="Tiêu đề (vd: Arc 1, Cao trào...)"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
            />
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, minHeight: 100 }]}
              placeholder="Nội dung / Ghi chú"
              placeholderTextColor={colors.textMuted}
              value={content}
              onChangeText={setContent}
              multiline
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity style={[styles.btn, { backgroundColor: colors.border }]} onPress={() => setVisible(false)}>
                <Text style={{ color: colors.text }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} onPress={handleCreate}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Lưu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
  modal: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  input: { borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1 },
  btn: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
});