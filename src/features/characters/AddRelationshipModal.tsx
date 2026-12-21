import React, { useState, useMemo, useEffect } from 'react';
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
  Keyboard,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Character, RelationshipType } from '../../shared/types/character';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

interface Props {
  visible: boolean;
  fromCharacter: Character;
  allCharacters: Character[];
  relationshipTypes: RelationshipType[];
  /** ID đối tượng đã có quan hệ 1 chiều trỏ ngược về fromCharacter */
  reverseOneWayTargetIds?: string[];
  /** ID đối tượng đã có quan hệ 2 chiều với fromCharacter */
  existingBidirectionalTargetIds?: string[];
  onAdd: (params: {
    toCharacterId: string;
    relationshipTypeId: string;
    isBidirectional: boolean;
    /** true = fromCharacter giữ nhãn chính; false = fromCharacter giữ nhãn ngược (inverse_label) */
    asPrimaryRole?: boolean;
    note?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export default function AddRelationshipModal({
  visible,
  fromCharacter,
  allCharacters,
  relationshipTypes,
  reverseOneWayTargetIds = [],
  existingBidirectionalTargetIds = [],
  onAdd,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [selectedToId, setSelectedToId] = useState<string | null>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [asPrimaryRole, setAsPrimaryRole] = useState(true);
  const [isBidirectional, setIsBidirectional] = useState(false);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const selectedType = useMemo(
    () => relationshipTypes.find((t) => t.id === selectedTypeId) ?? null,
    [relationshipTypes, selectedTypeId]
  );

  const hasInverseLabel = Boolean(selectedType?.inverse_label?.trim());

  const isAlreadyBidirectional = useMemo(
    () => (selectedToId ? existingBidirectionalTargetIds.includes(selectedToId) : false),
    [selectedToId, existingBidirectionalTargetIds]
  );

  const isReverseOneWayLocked = useMemo(
    () => (selectedToId ? reverseOneWayTargetIds.includes(selectedToId) : false),
    [selectedToId, reverseOneWayTargetIds]
  );

  useEffect(() => {
    if (!selectedType) return;
    if (hasInverseLabel) {
      // Quan hệ có cặp đối ứng (Sư phụ / Đệ tử): mặc định 1 chiều có chiều vai trò, không bật đồng bộ 2 chiều
      setIsBidirectional(false);
      setAsPrimaryRole(true);
    } else if (isReverseOneWayLocked || isAlreadyBidirectional) {
      setIsBidirectional(false);
    }
  }, [selectedType, hasInverseLabel, isReverseOneWayLocked, isAlreadyBidirectional]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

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

  const selectedTarget = useMemo(
    () => allCharacters.find((c) => c.id === selectedToId) ?? null,
    [allCharacters, selectedToId]
  );

  const resetAndClose = () => {
    setSelectedToId(null);
    setSelectedTypeId(null);
    setAsPrimaryRole(true);
    setIsBidirectional(false);
    setNote('');
    setSearch('');
    onClose();
  };

  const handleSave = async () => {
    if (!selectedToId) {
      Alert.alert('Lỗi', 'Vui lòng chọn đối tượng quan hệ');
      return;
    }
    if (!selectedTypeId) {
      Alert.alert('Lỗi', 'Vui lòng chọn loại quan hệ');
      return;
    }
    if (isAlreadyBidirectional) {
      Alert.alert(
        'Đã có quan hệ 2 chiều',
        'Hai nhân vật này đã có quan hệ đối xứng. Hãy xóa quan hệ cũ trước nếu muốn đổi.'
      );
      return;
    }

    setLoading(true);
    try {
      const finalBidirectional =
        hasInverseLabel || isReverseOneWayLocked ? false : isBidirectional;

      await onAdd({
        toCharacterId: selectedToId,
        relationshipTypeId: selectedTypeId,
        isBidirectional: finalBidirectional,
        asPrimaryRole: hasInverseLabel ? asPrimaryRole : true,
        note: note.trim() || undefined,
      });
      resetAndClose();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể thêm quan hệ');
    } finally {
      setLoading(false);
    }
  };

  const biSwitchDisabled = hasInverseLabel || isReverseOneWayLocked || isAlreadyBidirectional;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={resetAndClose}>
      <View
        style={[
          styles.overlay,
          { paddingBottom: keyboardHeight > 0 ? keyboardHeight : 0 },
        ]}
      >
        <View
          style={[
            styles.modal,
            { paddingBottom: Math.max(insets.bottom, 16) + 8 },
          ]}
        >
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
          />

          <FlatList
            data={filteredCharacters}
            keyExtractor={(item) => item.id}
            style={styles.list}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.empty}>Không tìm thấy nhân vật phù hợp</Text>
            }
            renderItem={({ item }) => {
              const isSelected = selectedToId === item.id;
              return (
                <TouchableOpacity
                  style={[styles.charItem, isSelected && styles.charItemActive]}
                  onPress={() => setSelectedToId(item.id)}
                >
                  <Text style={[styles.charName, isSelected && styles.charNameActive]}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />

          <KeyboardSafeForm
            extraBottomSpace={20}
            autoScrollOnShow={false}
            style={styles.formScroll}
          >
            <Text style={styles.label}>Loại quan hệ</Text>
            <FlatList
              data={relationshipTypes}
              keyExtractor={(item) => item.id}
              horizontal
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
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

            {/* Chọn vai trò của nhân vật hiện tại khi loại quan hệ có nhãn ngược */}
            {selectedType && hasInverseLabel && (
              <View style={styles.roleBox}>
                <Text style={styles.label}>
                  Vai trò của “{fromCharacter.name}” là gì?
                </Text>
                <View style={styles.roleChoices}>
                  <TouchableOpacity
                    style={[styles.roleChip, asPrimaryRole && styles.roleChipActive]}
                    onPress={() => setAsPrimaryRole(true)}
                  >
                    <Text style={[styles.roleText, asPrimaryRole && styles.roleTextActive]}>
                      {selectedType.label}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.roleChip, !asPrimaryRole && styles.roleChipActive]}
                    onPress={() => setAsPrimaryRole(false)}
                  >
                    <Text style={[styles.roleText, !asPrimaryRole && styles.roleTextActive]}>
                      {selectedType.inverse_label}
                    </Text>
                  </TouchableOpacity>
                </View>
                {selectedTarget && (
                  <Text style={styles.previewText}>
                    {fromCharacter.name} (
                    {asPrimaryRole ? selectedType.label : selectedType.inverse_label}){' '}
                    {selectedTarget.name}
                    {'\n'}→ Tự động gắn bên kia:{' '}
                    {selectedTarget.name} (
                    {asPrimaryRole ? selectedType.inverse_label : selectedType.label}){' '}
                    {fromCharacter.name}
                  </Text>
                )}
              </View>
            )}

            {/* Quan hệ đơn phương (không có inverse_label) */}
            {selectedType && !hasInverseLabel && (
              <>
                <View style={styles.bidirectionalRow}>
                  <Text style={styles.bidirectionalLabel}>Đồng bộ 2 chiều</Text>
                  <Switch
                    value={biSwitchDisabled ? false : isBidirectional}
                    disabled={biSwitchDisabled}
                    onValueChange={setIsBidirectional}
                    trackColor={{ false: '#334155', true: '#3b82f6' }}
                    thumbColor="#f8fafc"
                  />
                </View>
                <Text style={styles.hint}>
                  {isAlreadyBidirectional
                    ? 'Hai nhân vật đã có quan hệ đối xứng.'
                    : isReverseOneWayLocked
                      ? 'Đã khóa 2 chiều vì đối tượng này đang có quan hệ 1 chiều trỏ về nhân vật hiện tại.'
                      : 'Tắt (mặc định): chỉ tạo 1 chiều A → B (ví dụ Tình yêu, bên B tự cài riêng). Bật: quan hệ đối xứng 2 bên.'}
                </Text>
              </>
            )}

            <TextInput
              style={styles.input}
              placeholder="Ghi chú (tùy chọn)"
              placeholderTextColor="#64748b"
              value={note}
              onChangeText={setNote}
            />

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={resetAndClose}>
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, loading && { opacity: 0.7 }]}
                onPress={handleSave}
                disabled={loading}
              >
                <Text style={styles.saveText}>
                  {loading ? 'Đang lưu...' : 'Thêm quan hệ'}
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardSafeForm>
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
    paddingHorizontal: 20,
    paddingTop: 20,
    maxHeight: '90%',
  },
  formScroll: {
    flexGrow: 0,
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
  list: { maxHeight: 140, marginBottom: 12 },
  charItem: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#0f172a',
  },
  charItemActive: { backgroundColor: '#1d4ed8' },
  charName: { color: '#e2e8f0', fontSize: 15 },
  charNameActive: { color: '#fff', fontWeight: '700' },
  empty: { color: '#64748b', textAlign: 'center', padding: 14 },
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
  roleBox: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  roleChoices: { flexDirection: 'row', gap: 8, marginTop: 4 },
  roleChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#475569',
    alignItems: 'center',
  },
  roleChipActive: { backgroundColor: '#2563eb', borderColor: '#60a5fa' },
  roleText: { color: '#cbd5e1', fontWeight: '600', fontSize: 13 },
  roleTextActive: { color: '#fff', fontWeight: '700' },
  previewText: { color: '#93c5fd', fontSize: 12, marginTop: 10, lineHeight: 18 },
  bidirectionalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  bidirectionalLabel: { color: '#e2e8f0', fontSize: 15, fontWeight: '600' },
  hint: { color: '#94a3b8', fontSize: 12, marginBottom: 12, lineHeight: 17 },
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