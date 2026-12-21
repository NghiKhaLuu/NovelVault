import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, TextInput, Modal, Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getEvents, createEvent, deleteEvent, TimelineEvent } from './timelineService';
import { useTheme } from '../../core/theme/ThemeContext';

export default function TimelinePanel({ storyId }: { storyId: string }) {
  const { colors } = useTheme();
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [visible, setVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');

  const load = useCallback(async () => {
    setEvents(await getEvents(storyId));
  }, [storyId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleCreate = async () => {
    if (!title.trim()) return;
    await createEvent({ storyId, title, description, eventDate });
    setVisible(false);
    setTitle('');
    setDescription('');
    setEventDate('');
    load();
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.toolbar}>
        <Text style={[styles.title, { color: colors.text }]}>Dòng thời gian</Text>
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={() => setVisible(true)}>
          <Text style={styles.addText}>+ Sự kiện</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={events}
        keyExtractor={(i) => i.id}
        ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 40 }}>Chưa có sự kiện nào</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            onLongPress={() => {
              Alert.alert('Xóa sự kiện', item.title, [
                { text: 'Hủy', style: 'cancel' },
                { text: 'Xóa', style: 'destructive', onPress: async () => { await deleteEvent(item.id); load(); } },
              ]);
            }}
          >
            {item.event_date ? <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>{item.event_date}</Text> : null}
            <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
            {item.description ? <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={2}>{item.description}</Text> : null}
          </TouchableOpacity>
        )}
      />

      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={[styles.modal, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Thêm sự kiện</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]} placeholder="Tiêu đề" placeholderTextColor={colors.textMuted} value={title} onChangeText={setTitle} />
            <TextInput style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]} placeholder="Thời điểm (vd: Năm 3, Chương 12...)" placeholderTextColor={colors.textMuted} value={eventDate} onChangeText={setEventDate} />
            <TextInput style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, minHeight: 80 }]} placeholder="Mô tả" placeholderTextColor={colors.textMuted} value={description} onChangeText={setDescription} multiline />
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
  cardTitle: { fontSize: 15, fontWeight: '700', marginTop: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  input: { borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1 },
  btn: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
});