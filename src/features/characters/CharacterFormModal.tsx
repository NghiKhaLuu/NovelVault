import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { Character, CHARACTER_ROLES } from '../../shared/types/character';
import { World } from '../../shared/types/story';
import { parseAliases } from './characterService';

interface Props {
  visible: boolean;
  character?: Character | null;
  worlds: World[];
  onSave: (data: {
    name: string;
    aliases: string[];
    role: string | null;
    worldId: string | null;
    bio: string;
  }) => Promise<void>;
  onClose: () => void;
}

export default function CharacterFormModal({
  visible,
  character,
  worlds,
  onSave,
  onClose,
}: Props) {
  const [name, setName] = useState('');
  const [aliasesText, setAliasesText] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [worldId, setWorldId] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (character) {
      setName(character.name);
      setAliasesText(parseAliases(character.aliases_json).join(', '));
      setRole(character.role);
      setWorldId(character.world_id);
      setBio(character.bio || '');
    } else {
      setName('');
      setAliasesText('');
      setRole(null);
      setWorldId(null);
      setBio('');
    }
  }, [character, visible]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Lỗi', 'Tên nhân vật không được để trống');
      return;
    }
    setLoading(true);
    try {
      const aliases = aliasesText
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      await onSave({
        name: name.trim(),
        aliases,
        role,
        worldId,
        bio: bio.trim(),
      });
      onClose();
    } catch (e: any) {
      Alert.alert('Lỗi', e.message || 'Không thể lưu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>
              {character ? 'Sửa nhân vật' : 'Thêm nhân vật mới'}
            </Text>

            <Text style={styles.label}>Tên nhân vật *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: Lưu Đỉnh Thư"
              placeholderTextColor="#64748b"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Tên gọi khác (aliases)</Text>
            <TextInput
              style={styles.input}
              placeholder="Cách nhau bởi dấu phẩy"
              placeholderTextColor="#64748b"
              value={aliasesText}
              onChangeText={setAliasesText}
            />

            <Text style={styles.label}>Vai trò</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {CHARACTER_ROLES.map((r) => (
                <TouchableOpacity
                  key={r.value}
                  style={[styles.chip, role === r.value && styles.chipActive]}
                  onPress={() => setRole(role === r.value ? null : r.value)}
                >
                  <Text style={[styles.chipText, role === r.value && styles.chipTextActive]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Thế giới trực thuộc</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              <TouchableOpacity
                style={[styles.chip, worldId === null && styles.chipActive]}
                onPress={() => setWorldId(null)}
              >
                <Text style={[styles.chipText, worldId === null && styles.chipTextActive]}>
                  Không chọn
                </Text>
              </TouchableOpacity>
              {worlds.map((w) => (
                <TouchableOpacity
                  key={w.id}
                  style={[styles.chip, worldId === w.id && styles.chipActive]}
                  onPress={() => setWorldId(w.id)}
                >
                  <Text style={[styles.chipText, worldId === w.id && styles.chipTextActive]}>
                    {w.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Tiểu sử / Thiết lập</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Mô tả nhân vật..."
              placeholderTextColor="#64748b"
              value={bio}
              onChangeText={setBio}
              multiline
              textAlignVertical="top"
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
                <Text style={styles.saveText}>{loading ? 'Đang lưu...' : 'Lưu'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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
    maxHeight: '90%',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#f8fafc', marginBottom: 16 },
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
  textArea: { minHeight: 90, textAlignVertical: 'top' },
  chipRow: { marginBottom: 12, maxHeight: 40 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#0f172a',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: { backgroundColor: '#3b82f6', borderColor: '#3b82f6' },
  chipText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8, marginBottom: 20 },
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