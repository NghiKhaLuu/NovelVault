import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  FlatList,
  Switch,
  Alert,
} from 'react-native';
import { Character, RelationshipType } from '../../shared/types/character';

interface Props {
  visible: boolean;
  fromCharacter: Character;
  allCharacters: Character[];
  relationshipTypes: RelationshipType[];
  onAdd: (params: {
    toCharacterId: string;
    relationshipTypeId: string;
    isBidirectional: boolean;
    note?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export default function AddRelationshipModal({
  visible,
  fromCharacter,
  allCharacters,
  relationshipTypes,
  onAdd,
  onClose,
}: Props) {
  const [search, setSearch] = useState('');
  const [selectedToId, setSelectedToId] = useState<string | null>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [isBidirectional, setIsBidirectional] = useState(true);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  // Lọc bỏ chính nhân vật đang chọn + tìm kiếm
  const filteredCharacters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCharacters
      .filter((c) => c.id !== fromCharacter.id)
      .filter((c) => {
        if (!q) return true;
        const nameMatch = c.name.toLowerCase().includes(q);
        let aliasMatch = false;
        try {
          const aliases = c.aliases_json ? JSON.parse(c.aliases_json) : [];
          aliasMatch = Array.isArray(aliases)
            ? aliases.some((a: string) => a.toLowerCase().includes(q))
            : false;
        } catch {}
        return nameMatch || aliasMatch;
      });
  }, [allCharacters, fromCharacter.id, search]);

  const handleSave = async () => {
    if (!selectedToId) {
      Alert.alert('Lỗi', 'Vui lòng chọn đối tượng quan hệ');
      return;
    }
    if (!selectedTypeId) {
      Alert.alert('Lỗi', 'Vui lòng chọn loại quan hệ');
      return;
    }

    setLoading(true);
    try {
      await onAdd({
        toCharacterId: selectedToId,
        relationshipTypeId: selectedTypeId,
        isBidirectional,
        note: note.trim() || undefined,
      });
      // reset
      setSelectedToId(null);
      setSelectedTypeId(null);
      setNote('');
      setSearch('');
      onClose();
    } catch (e: any) {
      Alert.alert('Lỗi', e.message || 'Không thể thêm quan hệ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>
            Thêm quan hệ cho “{fromCharacter.name}”
          </Text>

          <Text style={styles.label}>Tìm & chọn đối tượng</Text>
          <TextInput
            style={styles.input}
            placeholder="Gõ tên để lọc..."
            placeholderTextColor="#64748b"
            value={search}
            onChangeText={setSearch}
            autoFocus
          />

          <FlatList
            data={filteredCharacters}
            keyExtractor={(item) => item.id}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.empty}>Không tìm thấy nhân vật phù hợp</Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.charItem,
                  selectedToId === item.id && styles.charItemActive,
                ]}
                onPress={() => setSelectedToId(item.id)}
              >
                <Text
                  style={[
                    styles.charName,
                    selectedToId === item.id && styles.charNameActive,
                  ]}
                >
                  {item.name}
                </Text>
              </TouchableOpacity>
            )}
          />

          <Text style={styles.label}>Loại quan hệ</Text>
          <FlatList
            data={relationshipTypes}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.typeList}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.typeChip,
                  selectedTypeId === item.id && styles.typeChipActive,
                ]}
                onPress={() => setSelectedTypeId(item.id)}
              >
                <Text
                  style={[
                    styles.typeText,
                    selectedTypeId === item.id && styles.typeTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            )}
          />

          <View style={styles.bidirectionalRow}>
            <Text style={styles.bidirectionalLabel}>Cập nhật 2 chiều</Text>
            <Switch
              value={isBidirectional}
              onValueChange={setIsBidirectional}
              trackColor={{ false: '#334155', true: '#3b82f6' }}
              thumbColor="#f8fafc"
            />
          </View>
          <Text style={styles.hint}>
            Bật: tự tạo quan hệ ngược lại (dùng inverse_label nếu có)
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Ghi chú (tùy chọn)"
            placeholderTextColor="#64748b"
            value={note}
            onChangeText={setNote}
          />

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, loading && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={loading}
            >
              <Text style={styles.saveText}>{loading ? 'Đang lưu...' : 'Thêm quan hệ'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  title: { fontSize: 17, fontWeight: '700', color: '#f8fafc', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a3b8', marginBottom: 6 },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#f1f5f9',
    fontSize: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  list: { maxHeight: 160, marginBottom: 12 },
  charItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#0f172a',
  },
  charItemActive: { backgroundColor: '#1d4ed8' },
  charName: { color: '#e2e8f0', fontSize: 15 },
  charNameActive: { color: '#fff', fontWeight: '700' },
  empty: { color: '#64748b', textAlign: 'center', padding: 16 },
  typeList: { maxHeight: 44, marginBottom: 12 },
  typeChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#0f172a',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  typeChipActive: { backgroundColor: '#3b82f6', borderColor: '#3b82f6' },
  typeText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  typeTextActive: { color: '#fff' },
  bidirectionalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  bidirectionalLabel: { color: '#e2e8f0', fontSize: 15, fontWeight: '600' },
  hint: { color: '#64748b', fontSize: 12, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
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