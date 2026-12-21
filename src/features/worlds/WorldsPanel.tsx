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
  getWorldsByStory,
  createWorld,
  updateWorld,
  deleteWorld,
  parseWorldDetails,
} from './worldService';
import { World, WorldDetails } from '../../shared/types/story';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

interface Props {
  storyId: string;
}

export default function WorldsPanel({ storyId }: Props) {
  const insets = useSafeAreaInsets();
  const [worlds, setWorlds] = useState<World[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [powerSystem, setPowerSystem] = useState('');
  const [rules, setRules] = useState('');
  const [factions, setFactions] = useState('');
  const [locations, setLocations] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const list = await getWorldsByStory(storyId);
    setWorlds(list);
  }, [storyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setPowerSystem('');
    setRules('');
    setFactions('');
    setLocations('');
    setNotes('');
    setModalVisible(true);
  };

  const openEdit = (world: World) => {
    setEditingId(world.id);
    setName(world.name);
    setDescription(world.description || '');
    const details = parseWorldDetails(world.details_json);
    setPowerSystem(details.powerSystem || '');
    setRules(details.rules || '');
    setFactions(details.factions || '');
    setLocations(details.locations || '');
    setNotes(details.notes || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Lỗi', 'Tên thế giới không được để trống');
      return;
    }

    const details: WorldDetails = {
      powerSystem: powerSystem.trim() || undefined,
      rules: rules.trim() || undefined,
      factions: factions.trim() || undefined,
      locations: locations.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateWorld(editingId, {
          name: trimmedName,
          description: description.trim(),
          details_json: JSON.stringify(details),
        });
      } else {
        await createWorld({
          storyId,
          name: trimmedName,
          description: description.trim() || undefined,
          details,
        });
      }

      setModalVisible(false);
      await load();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu thế giới');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Xóa thế giới', 'Bạn có chắc muốn xóa thế giới này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          await deleteWorld(id);
          await load();
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: World }) => {
    const details = parseWorldDetails(item.details_json);
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => openEdit(item)}
        onLongPress={() => handleDelete(item.id)}
      >
        <Text style={styles.cardTitle}>{item.name}</Text>
        {item.description ? (
          <Text style={styles.cardDesc} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        {details.powerSystem ? (
          <Text style={styles.meta} numberOfLines={1}>
            Hệ thống: {details.powerSystem}
          </Text>
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Text style={styles.sectionTitle}>Thế giới / Vị diện</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
          <Text style={styles.addBtnText}>+ Thêm thế giới</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={worlds}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Chưa có thế giới nào. Bấm “+ Thêm thế giới” để bắt đầu xây dựng.
          </Text>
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
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <KeyboardSafeForm
              manageKeyboardInset={false}
              extraBottomSpace={16}
              autoScrollOnShow={false}
            >
              <Text style={styles.modalTitle}>
                {editingId ? 'Sửa thế giới' : 'Thêm thế giới mới'}
              </Text>

              <Text style={styles.label}>Tên thế giới *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ví dụ: Huyền Thiên Giới"
                placeholderTextColor="#64748b"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.label}>Mô tả tổng quan</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Mô tả thế giới..."
                placeholderTextColor="#64748b"
                value={description}
                onChangeText={setDescription}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.label}>Hệ thống cảnh giới / Sức mạnh</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Ví dụ: Luyện Khí → Trúc Cơ → Kim丹 → ..."
                placeholderTextColor="#64748b"
                value={powerSystem}
                onChangeText={setPowerSystem}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.label}>Quy tắc thế giới</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Các quy tắc đặc biệt..."
                placeholderTextColor="#64748b"
                value={rules}
                onChangeText={setRules}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.label}>Thế lực</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Các môn phái, gia tộc, quốc gia..."
                placeholderTextColor="#64748b"
                value={factions}
                onChangeText={setFactions}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.label}>Địa danh quan trọng</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Các địa điểm chính..."
                placeholderTextColor="#64748b"
                value={locations}
                onChangeText={setLocations}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.label}>Ghi chú thêm</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Ghi chú khác..."
                placeholderTextColor="#64748b"
                value={notes}
                onChangeText={setNotes}
                multiline
                textAlignVertical="top"
              />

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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#f1f5f9', marginBottom: 4 },
  cardDesc: { fontSize: 14, color: '#cbd5e1', marginBottom: 4 },
  meta: { fontSize: 12, color: '#94a3b8' },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40, paddingHorizontal: 20 },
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
  label: { fontSize: 13, fontWeight: '600', color: '#94a3b8', marginBottom: 6 },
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
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8, marginBottom: 12 },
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