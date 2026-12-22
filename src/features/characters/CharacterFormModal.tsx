import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Alert,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  Character,
  CHARACTER_ROLES,
  GENDER_OPTIONS,
  CharacterGender,
  RelationshipType,
} from '../../shared/types/character';
import { World } from '../../shared/types/story';
import { parseAliases } from './characterService';
import CharacterAvatar from '../../shared/components/CharacterAvatar';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';
import OptionManagerModal from '../../shared/components/OptionManagerModal';
import {
  listTaxonomies,
  TaxonomyItem,
} from '../taxonomy/taxonomyService';

interface PendingRelation {
  toCharacterId: string;
  toCharacterName: string;
  relationshipTypeId: string;
  relationshipLabel: string;
  isBidirectional: boolean;
  note: string;
}

interface Props {
  visible: boolean;
  character?: Character | null;
  worlds: World[];
  allCharacters: Character[];
  relationshipTypes: RelationshipType[];
  onCreateType: (label: string, inverse?: string) => Promise<RelationshipType>;
  onSave: (data: {
    name: string;
    aliases: string[];
    role: string | null;
    worldId: string | null;
    bio: string;
    gender: CharacterGender;
    ageText: string;
    appearance: string;
    personality: string;
    motivation: string;
    avatarUri: string | null;
    pendingRelations: PendingRelation[];
  }) => Promise<void>;
  onClose: () => void;
}

export default function CharacterFormModal({
  visible,
  character,
  worlds,
  allCharacters,
  relationshipTypes,
  onCreateType,
  onSave,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [aliasesText, setAliasesText] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [worldId, setWorldId] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [gender, setGender] = useState<CharacterGender>('unknown');
  const [ageText, setAgeText] = useState('');
  const [appearance, setAppearance] = useState('');
  const [personality, setPersonality] = useState('');
  const [motivation, setMotivation] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [pendingRelations, setPendingRelations] = useState<PendingRelation[]>([]);
  const [showAddRel, setShowAddRel] = useState(false);
  const [relToId, setRelToId] = useState<string | null>(null);
  const [relTypeId, setRelTypeId] = useState<string | null>(null);
  const [relBidirectional, setRelBidirectional] = useState(true);
  const [relNote, setRelNote] = useState('');

  const [genderOptions, setGenderOptions] = useState<TaxonomyItem[]>([]);
  const [roleOptions, setRoleOptions] = useState<TaxonomyItem[]>([]);
  const [manageKind, setManageKind] = useState<'gender' | 'character_role' | null>(null);

  useEffect(() => {
    if (character) {
      setName(character.name);
      setAliasesText(parseAliases(character.aliases_json).join(', '));
      setRole(character.role);
      setWorldId(character.world_id);
      setBio(character.bio || '');
      setGender((character.gender as CharacterGender) || 'unknown');
      setAgeText(character.age_text || '');
      setAppearance(character.appearance || '');
      setPersonality(character.personality || '');
      setMotivation(character.motivation || '');
      setAvatarUri(character.avatar_uri);
      setPendingRelations([]);
    } else {
      setName('');
      setAliasesText('');
      setRole(null);
      setWorldId(null);
      setBio('');
      setGender('unknown');
      setAgeText('');
      setAppearance('');
      setPersonality('');
      setMotivation('');
      setAvatarUri(null);
      setPendingRelations([]);
    }
    setShowAddRel(false);
  }, [character, visible]);

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const addPendingRelation = () => {
    if (!relToId || !relTypeId) {
      Alert.alert('Thiếu thông tin', 'Chọn đối tượng và loại quan hệ');
      return;
    }
    const toChar = allCharacters.find((c) => c.id === relToId);
    const rType = relationshipTypes.find((t) => t.id === relTypeId);
    if (!toChar || !rType) return;

    setPendingRelations((prev) => [
      ...prev,
      {
        toCharacterId: relToId,
        toCharacterName: toChar.name,
        relationshipTypeId: relTypeId,
        relationshipLabel: rType.label,
        isBidirectional: relBidirectional,
        note: relNote.trim(),
      },
    ]);
    setRelToId(null);
    setRelTypeId(null);
    setRelNote('');
    setShowAddRel(false);
  };

  const handleCreateTypeQuick = async (label: string, inverse?: string) => {
    try {
      const rt = await onCreateType(label, inverse);
      setRelTypeId(rt.id);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể tạo loại quan hệ');
    }
  };

  const handleSave = async () => {
    if (loading) return;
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
        gender,
        ageText: ageText.trim(),
        appearance: appearance.trim(),
        personality: personality.trim(),
        motivation: motivation.trim(),
        avatarUri,
        pendingRelations,
      });
      onClose();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu');
    } finally {
      setLoading(false);
    }
  };

  const otherCharacters = allCharacters.filter((c) => c.id !== character?.id);

  const SUGGESTED_RELATIONSHIP_TYPES: Array<{ label: string; inverse_label?: string }> = [
    { label: 'Đồng minh', inverse_label: 'Đồng minh' },
    { label: 'Đối thủ', inverse_label: 'Đối thủ' },
    { label: 'Gia đình', inverse_label: 'Gia đình' },
    { label: 'Cấp trên', inverse_label: 'Cấp dưới' },
    { label: 'Thầy / Trò', inverse_label: 'Học trò / Thầy' },
  ];

  const loadTaxonomies = useCallback(async () => {
    try {
      const [g, r] = await Promise.all([
        listTaxonomies('gender'),
        listTaxonomies('character_role'),
      ]);
      setGenderOptions(g);
      setRoleOptions(r);
    } catch {
      // fallback im lặng — chip rỗng hoặc dùng GENDER_OPTIONS
    }
  }, []);

  useEffect(() => {
    if (visible) {
      loadTaxonomies();
    }
  }, [visible, loadTaxonomies]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.overlay, { paddingTop: insets.top + 24 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          style={[
            styles.modal,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          <KeyboardSafeForm
            manageKeyboardInset={false}
            extraBottomSpace={24}
            autoScrollOnShow={false}
          >
            <Text style={styles.title}>
              {character ? 'Sửa nhân vật' : 'Thêm nhân vật mới'}
            </Text>

            <TouchableOpacity style={styles.avatarWrap} onPress={pickAvatar}>
              <CharacterAvatar
                name={name || '?'}
                gender={gender}
                avatarUri={avatarUri}
                size={80}
              />
              <Text style={styles.avatarHint}>Chạm để chọn ảnh</Text>
            </TouchableOpacity>

            <Text style={styles.label}>Tên đầy đủ *</Text>
            <TextInput
              style={styles.input}
              placeholder="Tên nhân vật"
              placeholderTextColor="#64748b"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Tên gọi khác / Biệt danh</Text>
            <TextInput
              style={styles.input}
              placeholder="Cách nhau bởi dấu phẩy"
              placeholderTextColor="#64748b"
              value={aliasesText}
              onChangeText={setAliasesText}
            />

            <View style={styles.labelRow}>
              <Text style={styles.label}>Giới tính</Text>
              <TouchableOpacity onPress={() => setManageKind('gender')}>
                <Text style={styles.manageLink}>Quản lý</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.rowWrap}>
              {(genderOptions.length
                ? genderOptions.map((g) => ({ value: g.value, label: g.label }))
                : GENDER_OPTIONS
              ).map((g) => (
                <TouchableOpacity
                  key={g.value}
                  style={[styles.chip, gender === g.value && styles.chipActive]}
                  onPress={() => setGender(g.value)}
                >
                  <Text style={[styles.chipText, gender === g.value && styles.chipTextActive]}>
                    {g.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Tuổi / Ngày sinh</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: 17 hoặc 1990-05-12"
              placeholderTextColor="#64748b"
              value={ageText}
              onChangeText={setAgeText}
            />

                        <View style={styles.labelRow}>
              <Text style={styles.label}>Vai trò</Text>
              <TouchableOpacity onPress={() => setManageKind('character_role')}>
                <Text style={styles.manageLink}>Quản lý</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {(roleOptions.length
                ? roleOptions.map((r) => ({ value: r.value, label: r.label }))
                : CHARACTER_ROLES
              ).map((r) => (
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

            <Text style={styles.label}>Ngoại hình</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Mô tả ngoại hình..."
              placeholderTextColor="#64748b"
              value={appearance}
              onChangeText={setAppearance}
              multiline
            />

            <Text style={styles.label}>Tính cách</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Đặc điểm tính cách..."
              placeholderTextColor="#64748b"
              value={personality}
              onChangeText={setPersonality}
              multiline
            />

            <Text style={styles.label}>Mục tiêu / Động cơ</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Mục tiêu của nhân vật..."
              placeholderTextColor="#64748b"
              value={motivation}
              onChangeText={setMotivation}
              multiline
            />

            <Text style={styles.label}>Tiểu sử / Quá khứ</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Tiểu sử..."
              placeholderTextColor="#64748b"
              value={bio}
              onChangeText={setBio}
              multiline
            />

            {!character && otherCharacters.length > 0 && (
              <View style={styles.relSection}>
                <Text style={styles.label}>Thiết lập quan hệ (tùy chọn)</Text>
                {pendingRelations.map((pr, idx) => (
                  <View key={idx} style={styles.pendingRel}>
                    <Text style={styles.pendingRelText}>
                      → {pr.toCharacterName} ({pr.relationshipLabel})
                      {pr.isBidirectional ? ' • 2 chiều' : ''}
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setPendingRelations((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Text style={styles.removeRel}>Xóa</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity
                  style={styles.addRelBtn}
                  onPress={() => setShowAddRel(true)}
                >
                  <Text style={styles.addRelBtnText}>+ Thêm quan hệ</Text>
                </TouchableOpacity>
              </View>
            )}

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
          </KeyboardSafeForm>

          {showAddRel && (
            <View style={styles.subModal}>
              <KeyboardSafeForm
                manageKeyboardInset={false}
                extraBottomSpace={24}
                autoScrollOnShow={false}
              >
                <Text style={styles.subTitle}>Thêm quan hệ</Text>

                <Text style={styles.label}>Đối tượng</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                  {otherCharacters.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.chip, relToId === c.id && styles.chipActive]}
                      onPress={() => setRelToId(c.id)}
                    >
                      <Text style={[styles.chipText, relToId === c.id && styles.chipTextActive]}>
                        {c.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={styles.label}>Loại quan hệ</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                  {relationshipTypes.map((t) => (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.chip, relTypeId === t.id && styles.chipActive]}
                      onPress={() => setRelTypeId(t.id)}
                    >
                      <Text style={[styles.chipText, relTypeId === t.id && styles.chipTextActive]}>
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={styles.hint}>Gợi ý nhanh (chạm để tạo):</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                  {SUGGESTED_RELATIONSHIP_TYPES.map((s) => (
                    <TouchableOpacity
                      key={s.label}
                      style={styles.suggestChip}
                      onPress={() => handleCreateTypeQuick(s.label, s.inverse_label)}
                    >
                      <Text style={styles.suggestText}>{s.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View style={styles.biRow}>
                  <Text style={styles.biLabel}>Cập nhật 2 chiều</Text>
                  <Switch
                    value={relBidirectional}
                    onValueChange={setRelBidirectional}
                    trackColor={{ false: '#334155', true: '#3b82f6' }}
                  />
                </View>

                <TextInput
                  style={styles.input}
                  placeholder="Ghi chú (tùy chọn)"
                  placeholderTextColor="#64748b"
                  value={relNote}
                  onChangeText={setRelNote}
                />

                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setShowAddRel(false)}
                  >
                    <Text style={styles.cancelText}>Đóng</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={addPendingRelation}>
                    <Text style={styles.saveText}>Thêm</Text>
                  </TouchableOpacity>
                </View>
              </KeyboardSafeForm>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
            <OptionManagerModal
        visible={manageKind !== null}
        kind={manageKind || 'gender'}
        title={
          manageKind === 'gender'
            ? 'Quản lý giới tính'
            : manageKind === 'character_role'
            ? 'Quản lý vai trò'
            : 'Quản lý tùy chọn'
        }
        onClose={() => setManageKind(null)}
        onChanged={loadTaxonomies}
      />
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
    padding: 20,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#f8fafc', marginBottom: 12 },
  avatarWrap: { alignItems: 'center', marginBottom: 16 },
  avatarHint: { color: '#64748b', fontSize: 12, marginTop: 6 },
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
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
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
  relSection: { marginTop: 8, marginBottom: 12 },
  pendingRel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#0f172a',
    padding: 10,
    borderRadius: 8,
    marginBottom: 6,
  },
  pendingRelText: { color: '#e2e8f0', fontSize: 13, flex: 1 },
  removeRel: { color: '#f87171', fontSize: 13, fontWeight: '600' },
  addRelBtn: {
    backgroundColor: '#334155',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  addRelBtnText: { color: '#94a3b8', fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8, marginBottom: 12 },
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
  subModal: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#1e293b',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  subTitle: { fontSize: 17, fontWeight: '700', color: '#f8fafc', marginBottom: 12 },
  hint: { color: '#64748b', fontSize: 12, marginBottom: 6 },
  suggestChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#0f172a',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#475569',
  },
  suggestText: { color: '#94a3b8', fontSize: 12 },
  biRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  biLabel: { color: '#e2e8f0', fontSize: 14, fontWeight: '600' },
    labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  manageLink: { color: '#60a5fa', fontSize: 13, fontWeight: '600' },
});