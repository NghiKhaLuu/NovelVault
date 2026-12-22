import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';
import {
  TaxonomyItem,
  TaxonomyKind,
  listTaxonomies,
  createTaxonomy,
  updateTaxonomy,
  deleteTaxonomy,
} from '../../features/taxonomy/taxonomyService';

interface Props {
  visible: boolean;
  kind: TaxonomyKind;
  title?: string;
  onClose: () => void;
  onChanged?: () => void;
}

export default function OptionManagerModal({
  visible,
  kind,
  title,
  onClose,
  onChanged,
}: Props) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<TaxonomyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<TaxonomyItem | null>(null);
  const [label, setLabel] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listTaxonomies(kind, { includeHidden: true });
      setItems(list);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không tải được danh sách');
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    if (visible) {
      load();
      setFormOpen(false);
      setEditing(null);
      setLabel('');
      setIsDefault(false);
    }
  }, [visible, load]);

  const openCreate = () => {
    setEditing(null);
    setLabel('');
    setIsDefault(false);
    setFormOpen(true);
  };

  const openEdit = (item: TaxonomyItem) => {
    setEditing(item);
    setLabel(item.label);
    setIsDefault(item.is_default === 1);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmed = label.trim();
    if (!trimmed) {
      Alert.alert('Lỗi', 'Tên tùy chọn không được để trống');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateTaxonomy(editing.id, {
          label: trimmed,
          is_default: isDefault ? 1 : 0,
        });
      } else {
        await createTaxonomy({
          kind,
          label: trimmed,
          isDefault,
        });
      }
      setFormOpen(false);
      await load();
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: TaxonomyItem) => {
    Alert.alert(
      'Xóa tùy chọn',
      `Xóa “${item.label}”? Các bản ghi cũ vẫn giữ nguyên giá trị đã lưu.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTaxonomy(item.id);
              await load();
              onChanged?.();
            } catch (e: any) {
              Alert.alert('Lỗi', e?.message || 'Không thể xóa');
            }
          },
        },
      ]
    );
  };

  const toggleHidden = async (item: TaxonomyItem) => {
    try {
      await updateTaxonomy(item.id, {
        is_hidden: item.is_hidden === 1 ? 0 : 1,
      });
      await load();
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể cập nhật');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.overlay, { paddingTop: insets.top + 24 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.modal, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <KeyboardSafeForm manageKeyboardInset={false} extraBottomSpace={24} autoScrollOnShow={false}>
            <View style={styles.header}>
              <Text style={styles.title}>{title || 'Quản lý tùy chọn'}</Text>
              <TouchableOpacity onPress={onClose}>
                <Text style={styles.close}>Đóng</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
              <Text style={styles.addBtnText}>+ Thêm tùy chọn</Text>
            </TouchableOpacity>

            {loading ? (
              <Text style={styles.hint}>Đang tải...</Text>
            ) : items.length === 0 ? (
              <Text style={styles.hint}>Chưa có tùy chọn nào</Text>
            ) : (
              <ScrollView
                style={styles.list}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
              >
                {items.map((item) => (
                  <View key={item.id} style={styles.row}>
                    <TouchableOpacity style={styles.rowMain} onPress={() => openEdit(item)}>
                      <Text
                        style={[
                          styles.rowLabel,
                          item.is_hidden === 1 && styles.rowHidden,
                        ]}
                      >
                        {item.label}
                        {item.is_default === 1 ? ' · mặc định' : ''}
                      </Text>
                      <Text style={styles.rowMeta}>{item.value}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => toggleHidden(item)} style={styles.miniBtn}>
                      <Text style={styles.miniBtnText}>
                        {item.is_hidden === 1 ? 'Hiện' : 'Ẩn'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item)} style={styles.miniBtn}>
                      <Text style={[styles.miniBtnText, { color: '#f87171' }]}>Xóa</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
          </KeyboardSafeForm>

          {formOpen && (
            <View style={styles.subModal}>
              <KeyboardSafeForm manageKeyboardInset={false} extraBottomSpace={24} autoScrollOnShow={false}>
                <Text style={styles.subTitle}>
                  {editing ? 'Sửa tùy chọn' : 'Thêm tùy chọn'}
                </Text>
                <Text style={styles.label}>Tên hiển thị *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ví dụ: Phi giới tính"
                  placeholderTextColor="#64748b"
                  value={label}
                  onChangeText={setLabel}
                  autoFocus
                />
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Đặt làm mặc định</Text>
                  <Switch
                    value={isDefault}
                    onValueChange={setIsDefault}
                    trackColor={{ false: '#334155', true: '#3b82f6' }}
                  />
                </View>
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setFormOpen(false)}
                    disabled={saving}
                  >
                    <Text style={styles.cancelText}>Hủy</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                    onPress={handleSave}
                    disabled={saving}
                  >
                    <Text style={styles.saveText}>
                      {saving ? 'Đang lưu...' : 'Lưu'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </KeyboardSafeForm>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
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
    flexShrink: 1,
    maxHeight: '88%',
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#f8fafc', flex: 1 },
  close: { color: '#60a5fa', fontWeight: '600', fontSize: 15 },
  addBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  addBtnText: { color: '#fff', fontWeight: '700' },
  hint: { color: '#64748b', textAlign: 'center', marginTop: 20 },
  list: { maxHeight: 360 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  rowMain: { flex: 1 },
  rowLabel: { color: '#f1f5f9', fontSize: 15, fontWeight: '600' },
  rowHidden: { color: '#64748b', textDecorationLine: 'line-through' },
  rowMeta: { color: '#64748b', fontSize: 11, marginTop: 2 },
  miniBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  miniBtnText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  subModal: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#1e293b',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  subTitle: { fontSize: 17, fontWeight: '700', color: '#f8fafc', marginBottom: 12 },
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
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  switchLabel: { color: '#e2e8f0', fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 12 },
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