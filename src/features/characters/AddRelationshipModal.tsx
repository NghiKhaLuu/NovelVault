import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Switch,
  Alert,
  KeyboardAvoidingView,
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
  reverseOneWayTargetIds?: string[];
  existingBidirectionalTargetIds?: string[];
  onUpdateTypeInverse?: (typeId: string, inverseLabel: string | null) => Promise<void>;
  onAdd: (params: {
    toCharacterId: string;
    relationshipTypeId: string;
    isBidirectional: boolean;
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
  onUpdateTypeInverse,
  onAdd,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [selectedToId, setSelectedToId] = useState<string | null>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [asPrimaryRole, setAsPrimaryRole] = useState(true);
  const [isBidirectional, setIsBidirectional] = useState(false);
  const [inverseDraft, setInverseDraft] = useState('');
  const [savingInverse, setSavingInverse] = useState(false);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const selectedType = useMemo(
    () => relationshipTypes.find((t) => t.id === selectedTypeId) ?? null,
    [relationshipTypes, selectedTypeId]
  );

  const isAlreadyBidirectional = useMemo(
    () => (selectedToId ? existingBidirectionalTargetIds.includes(selectedToId) : false),
    [selectedToId, existingBidirectionalTargetIds]
  );

  const isReverseOneWayLocked = useMemo(
    () => (selectedToId ? reverseOneWayTargetIds.includes(selectedToId) : false),
    [selectedToId, reverseOneWayTargetIds]
  );

  const biSwitchDisabled = isReverseOneWayLocked || isAlreadyBidirectional;

  const effectiveInverseLabel = useMemo(() => {
    if (isBidirectional) return '';
    const draft = inverseDraft.trim();
    if (draft) return draft;
    return selectedType?.inverse_label?.trim() || '';
  }, [isBidirectional, inverseDraft, selectedType]);

  const hasInverseLabel = Boolean(effectiveInverseLabel);

  const inverseSuggestions = useMemo(() => {
    if (!selectedType) return [];
    const currentLabel = selectedType.label.trim().toLowerCase();
    const currentInverse = inverseDraft.trim().toLowerCase();
    const seen = new Set<string>();
    const list: string[] = [];

    const pushCandidate = (raw?: string | null) => {
      const val = raw?.trim();
      if (!val) return;
      const key = val.toLowerCase();
      if (key === currentLabel || key === currentInverse || seen.has(key)) return;
      seen.add(key);
      list.push(val);
    };

    pushCandidate(selectedType.inverse_label);
    for (const rt of relationshipTypes) {
      pushCandidate(rt.label);
      pushCandidate(rt.inverse_label);
    }

    return list.slice(0, 12);
  }, [selectedType, inverseDraft, relationshipTypes]);

  useEffect(() => {
    if (!selectedType) {
      setInverseDraft('');
      return;
    }
    const inv = selectedType.inverse_label?.trim() ?? '';
    setInverseDraft(inv);
    setAsPrimaryRole(true);
    if (inv || isReverseOneWayLocked || isAlreadyBidirectional) {
      setIsBidirectional(false);
    }
  }, [selectedType, isReverseOneWayLocked, isAlreadyBidirectional]);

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

  const targetName = selectedTarget?.name || 'đối tượng';

  const resetAndClose = () => {
    setSelectedToId(null);
    setSelectedTypeId(null);
    setAsPrimaryRole(true);
    setIsBidirectional(false);
    setInverseDraft('');
    setNote('');
    setSearch('');
    onClose();
  };

  const handleToggleBidirectional = (next: boolean) => {
    if (biSwitchDisabled) return;
    setIsBidirectional(next);
    if (next) {
      setInverseDraft('');
      setAsPrimaryRole(true);
    }
  };

  const handleSaveInverse = async () => {
    if (!selectedType || !onUpdateTypeInverse || savingInverse) return;
    setSavingInverse(true);
    try {
      const cleaned = inverseDraft.trim() || null;
      await onUpdateTypeInverse(selectedType.id, cleaned);
      Alert.alert('Đã cập nhật', 'Đã lưu nhãn đối ứng cho loại quan hệ này.');
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể cập nhật loại quan hệ');
    } finally {
      setSavingInverse(false);
    }
  };

  const handleSave = async () => {
    if (loading) return;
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
      const finalBidirectional = isReverseOneWayLocked ? false : isBidirectional;

      await onAdd({
        toCharacterId: selectedToId,
        relationshipTypeId: selectedTypeId,
        isBidirectional: finalBidirectional,
        asPrimaryRole: !finalBidirectional && hasInverseLabel ? asPrimaryRole : true,
        note: note.trim() || undefined,
      });
      resetAndClose();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể thêm quan hệ');
    } finally {
      setLoading(false);
    }
  };

  const toRole = asPrimaryRole ? effectiveInverseLabel : selectedType?.label;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={resetAndClose}
    >
      <KeyboardAvoidingView
        style={[styles.overlay, { paddingTop: insets.top + 24 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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

          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={styles.list}
          >
            {filteredCharacters.length === 0 ? (
              <Text style={styles.empty}>Không tìm thấy nhân vật phù hợp</Text>
            ) : (
              filteredCharacters.map((item) => {
                const isSelected = selectedToId === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.charItem, isSelected && styles.charItemActive]}
                    onPress={() => setSelectedToId(item.id)}
                  >
                    <Text style={[styles.charName, isSelected && styles.charNameActive]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          <KeyboardSafeForm
            manageKeyboardInset={false}
            extraBottomSpace={12}
            autoScrollOnShow={false}
            style={styles.formScroll}
          >
            <Text style={styles.label}>Loại quan hệ</Text>
            <ScrollView
              horizontal
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              style={styles.typeList}
            >
              {relationshipTypes.map((item) => {
                const inv = item.inverse_label?.trim();
                const isSelected = selectedTypeId === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.typeChip,
                      isSelected && styles.typeChipActive,
                    ]}
                    onPress={() => setSelectedTypeId(item.id)}
                  >
                    <Text
                      style={[
                        styles.typeText,
                        isSelected && styles.typeTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {inv ? `${item.label} ↔ ${inv}` : item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {selectedType && (
              <View style={styles.bidirectionalRow}>
                <Text style={styles.bidirectionalLabel}>Đồng bộ 2 chiều (song phương)</Text>
                <Switch
                  value={biSwitchDisabled ? false : isBidirectional}
                  disabled={biSwitchDisabled}
                  onValueChange={handleToggleBidirectional}
                  trackColor={{ false: '#334155', true: '#3b82f6' }}
                  thumbColor="#f8fafc"
                />
              </View>
            )}

            {selectedType && !isBidirectional && (
              <View style={styles.roleBox}>
                <View style={styles.inverseHeaderRow}>
                  <Text style={styles.label}>
                    Quan hệ đơn lẻ ({fromCharacter.name} → {targetName})
                  </Text>
                  {onUpdateTypeInverse && (
                    <TouchableOpacity
                      onPress={handleSaveInverse}
                      disabled={savingInverse}
                      style={[styles.saveInverseBtn, savingInverse && { opacity: 0.7 }]}
                    >
                      <Text style={styles.saveInverseText}>
                        {savingInverse ? 'Lưu...' : 'Lưu cặp'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <Text style={styles.subLabel}>
                  Chọn nhanh nhãn ngược từ danh sách có sẵn (tùy chọn)
                </Text>
                {inverseSuggestions.length > 0 && (
                  <ScrollView
                    horizontal
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled"
                    showsHorizontalScrollIndicator={false}
                    style={styles.suggestRow}
                  >
                    {inverseSuggestions.map((label) => (
                      <TouchableOpacity
                        key={label}
                        style={styles.suggestChip}
                        onPress={() => setInverseDraft(label)}
                      >
                        <Text style={styles.suggestText}>{label}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                <TextInput
                  style={[styles.input, styles.compactInput]}
                  placeholder="Hoặc sửa nhãn ngược (để trống = đơn lẻ)"
                  placeholderTextColor="#64748b"
                  value={inverseDraft}
                  onChangeText={setInverseDraft}
                />

                {hasInverseLabel ? (
                  <>
                    <Text style={styles.label}>Xác nhận chiều quan hệ</Text>
                    <View style={styles.roleChoicesCol}>
                      <TouchableOpacity
                        style={[styles.roleOption, asPrimaryRole && styles.roleOptionActive]}
                        onPress={() => setAsPrimaryRole(true)}
                      >
                        <View style={[styles.radio, asPrimaryRole && styles.radioActive]}>
                          {asPrimaryRole && <View style={styles.radioDot} />}
                        </View>
                        <Text style={[styles.roleText, asPrimaryRole && styles.roleTextActive]}>
                          {fromCharacter.name} là {selectedType.label} của {targetName}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.roleOption, !asPrimaryRole && styles.roleOptionActive]}
                        onPress={() => setAsPrimaryRole(false)}
                      >
                        <View style={[styles.radio, !asPrimaryRole && styles.radioActive]}>
                          {!asPrimaryRole && <View style={styles.radioDot} />}
                        </View>
                        <Text style={[styles.roleText, !asPrimaryRole && styles.roleTextActive]}>
                          {fromCharacter.name} là {effectiveInverseLabel} của {targetName}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {selectedTarget && (
                      <Text style={styles.previewText}>
                        Chiều ngược lại: {selectedTarget.name} là {toRole} của {fromCharacter.name}
                      </Text>
                    )}
                  </>
                ) : (
                  <Text style={styles.hint}>
                    Đang tạo quan hệ đơn lẻ: {fromCharacter.name} ({selectedType.label}) → {targetName}.
                  </Text>
                )}
              </View>
            )}

            {selectedType && isBidirectional && (
              <Text style={styles.hint}>
                {isAlreadyBidirectional
                  ? 'Hai nhân vật đã có quan hệ đối xứng.'
                  : isReverseOneWayLocked
                    ? 'Đã khóa 2 chiều vì đối tượng này đang có quan hệ 1 chiều trỏ về nhân vật hiện tại.'
                    : `Quan hệ song phương: ${fromCharacter.name} ↔ ${targetName} (${selectedType.label}).`}
              </Text>
            )}

            <TextInput
              style={styles.input}
              placeholder="Ghi chú (tùy chọn)"
              placeholderTextColor="#64748b"
              value={note}
              onChangeText={setNote}
            />

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={resetAndClose} disabled={loading}>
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
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  formScroll: {
    flexGrow: 0,
  },
  title: { fontSize: 17, fontWeight: '700', color: '#f8fafc', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a3b8', marginBottom: 6 },
  subLabel: { fontSize: 12, color: '#64748b', marginBottom: 6 },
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
  compactInput: {
    paddingVertical: 9,
    fontSize: 14,
    marginBottom: 10,
  },
  list: { maxHeight: 132, marginBottom: 12 },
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
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#0f172a',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  typeChipActive: { backgroundColor: '#3b82f6', borderColor: '#3b82f6' },
  typeText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  typeTextActive: { color: '#fff' },
  suggestRow: { maxHeight: 36, marginBottom: 8 },
  suggestChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#475569',
  },
  suggestText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  roleBox: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  inverseHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  saveInverseBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#1d4ed8',
  },
  saveInverseText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  roleChoicesCol: { gap: 8, marginTop: 2 },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#475569',
  },
  roleOptionActive: { backgroundColor: '#1d4ed8', borderColor: '#60a5fa' },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#94a3b8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioActive: { borderColor: '#fff' },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  roleText: { color: '#e2e8f0', fontWeight: '600', fontSize: 13, flex: 1 },
  roleTextActive: { color: '#fff', fontWeight: '700' },
  previewText: { color: '#93c5fd', fontSize: 12, marginTop: 10, lineHeight: 18 },
  bidirectionalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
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