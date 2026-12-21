import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getCharactersByStory,
  createCharacter,
  updateCharacter,
  deleteCharacter,
  getRelationshipTypes,
  createRelationshipType,
  deleteRelationshipType,
  getRelationshipsByStory,
  addRelationship,
  addDirectedRelationship,
  removeRelationship,
  getRelationshipsOfCharacter,
  parseAliases,
} from './characterService';
import { getWorldsByStory } from '../worlds/worldService';
import {
  Character,
  RelationshipType,
  CharacterRelationship,
  CHARACTER_ROLES,
  CharacterGender,
} from '../../shared/types/character';
import { World } from '../../shared/types/story';
import CharacterFormModal from './CharacterFormModal';
import AddRelationshipModal from './AddRelationshipModal';
import RelationshipGraph from './RelationshipGraph';
import CharacterAvatar from '../../shared/components/CharacterAvatar';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

interface Props {
  storyId: string;
}

export default function CharactersPanel({ storyId }: Props) {
  const insets = useSafeAreaInsets();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [relTypes, setRelTypes] = useState<RelationshipType[]>([]);
  const [relationships, setRelationships] = useState<CharacterRelationship[]>([]);

  const [formVisible, setFormVisible] = useState(false);
  const [editingChar, setEditingChar] = useState<Character | null>(null);

  const [relModalVisible, setRelModalVisible] = useState(false);
  const [relFromChar, setRelFromChar] = useState<Character | null>(null);

  const [detailChar, setDetailChar] = useState<Character | null>(null);
  const [detailRels, setDetailRels] = useState<CharacterRelationship[]>([]);

  const [graphMode, setGraphMode] = useState<'none' | 'single' | 'all'>('none');
  const [graphCenterId, setGraphCenterId] = useState<string | undefined>();

  const [typeModalVisible, setTypeModalVisible] = useState(false);
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypeInverse, setNewTypeInverse] = useState('');
  const [savingType, setSavingType] = useState(false);

  const [expandedRelIds, setExpandedRelIds] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    const [chars, ws, types, rels] = await Promise.all([
      getCharactersByStory(storyId),
      getWorldsByStory(storyId),
      getRelationshipTypes(storyId),
      getRelationshipsByStory(storyId),
    ]);
    setCharacters(chars);
    setWorlds(ws);
    setRelTypes(types);
    setRelationships(rels);
  }, [storyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openCreate = () => {
    setEditingChar(null);
    setFormVisible(true);
  };

  const openEdit = (c: Character) => {
    setEditingChar(c);
    setFormVisible(true);
  };

  const handleSaveCharacter = async (data: {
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
    pendingRelations: {
      toCharacterId: string;
      relationshipTypeId: string;
      isBidirectional: boolean;
      note: string;
    }[];
  }) => {
    if (editingChar) {
      await updateCharacter(editingChar.id, {
        name: data.name,
        aliases_json: data.aliases.length ? JSON.stringify(data.aliases) : null,
        role: data.role,
        world_id: data.worldId,
        bio: data.bio || null,
        gender: data.gender,
        age_text: data.ageText || null,
        appearance: data.appearance || null,
        personality: data.personality || null,
        motivation: data.motivation || null,
        avatar_uri: data.avatarUri,
      });
    } else {
      const created = await createCharacter({
        storyId,
        name: data.name,
        aliases: data.aliases,
        role: data.role,
        worldId: data.worldId,
        bio: data.bio,
        gender: data.gender,
        ageText: data.ageText,
        appearance: data.appearance,
        personality: data.personality,
        motivation: data.motivation,
        avatarUri: data.avatarUri,
      });

      for (const pr of data.pendingRelations) {
        await addRelationship({
          storyId,
          fromCharacterId: created.id,
          toCharacterId: pr.toCharacterId,
          relationshipTypeId: pr.relationshipTypeId,
          isBidirectional: pr.isBidirectional,
          note: pr.note,
        });
      }
    }
    await load();
  };

  const handleCreateType = async (label: string, inverse?: string) => {
    const rt = await createRelationshipType({
      storyId,
      label,
      inverseLabel: inverse,
    });
    await load();
    return rt;
  };

  const handleDeleteCharacter = (c: Character) => {
    Alert.alert('Xóa nhân vật', `Xóa “${c.name}” và toàn bộ quan hệ liên quan?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          await deleteCharacter(c.id);
          setDetailChar(null);
          await load();
        },
      },
    ]);
  };

  const openAddRel = (c: Character) => {
    setRelFromChar(c);
    setRelModalVisible(true);
  };

  const handleAddRel = async (params: {
    toCharacterId: string;
    relationshipTypeId: string;
    isBidirectional: boolean;
    asPrimaryRole?: boolean;
    note?: string;
  }) => {
    if (!relFromChar) return;
    await addDirectedRelationship({
      storyId,
      fromCharacterId: relFromChar.id,
      ...params,
    });
    await load();
    if (detailChar?.id === relFromChar.id) {
      const rels = await getRelationshipsOfCharacter(relFromChar.id);
      setDetailRels(rels);
    }
  };

  const openDetail = async (c: Character) => {
    setDetailChar(c);
    const rels = await getRelationshipsOfCharacter(c.id);
    setDetailRels(rels);
  };

  const handleRemoveRel = (relId: string) => {
    Alert.alert('Xóa quan hệ', 'Bạn có chắc muốn xóa quan hệ này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          await removeRelationship(relId);
          await load();
          if (detailChar) {
            const rels = await getRelationshipsOfCharacter(detailChar.id);
            setDetailRels(rels);
          }
        },
      },
    ]);
  };

  const handleAddType = async () => {
    if (savingType) return;
    const trimmedLabel = newTypeLabel.trim();
    if (!trimmedLabel) return;

    setSavingType(true);
    try {
      await createRelationshipType({
        storyId,
        label: trimmedLabel,
        inverseLabel: newTypeInverse.trim() || null,
      });
      setNewTypeLabel('');
      setNewTypeInverse('');
      await load();
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể tạo loại quan hệ');
    } finally {
      setSavingType(false);
    }
  };

  const getTypeLabel = (typeId: string, isInverse = false) => {
    const t = relTypes.find((r) => r.id === typeId);
    if (!t) return '?';
    if (isInverse && t.inverse_label) return t.inverse_label;
    return t.label;
  };

  const SUGGESTED_RELATIONSHIP_TYPES: Array<{
    label: string;
    inverse_label?: string;
  }> = [
    { label: 'Đồng minh', inverse_label: 'Đồng minh' },
    { label: 'Đối thủ', inverse_label: 'Đối thủ' },
    { label: 'Gia đình', inverse_label: 'Gia đình' },
    { label: 'Cấp trên', inverse_label: 'Cấp dưới' },
    { label: 'Thầy / Trò', inverse_label: 'Học trò / Thầy' },
  ];

  const getCharName = (id: string) =>
    characters.find((c) => c.id === id)?.name || '???';

  const reverseOneWayTargetIds = React.useMemo(() => {
    if (!relFromChar) return [];
    return relationships
      .filter(
        (r) =>
          r.to_character_id === relFromChar.id &&
          r.is_bidirectional !== 1
      )
      .map((r) => r.from_character_id);
  }, [relationships, relFromChar]);

  const existingBidirectionalTargetIds = React.useMemo(() => {
    if (!relFromChar) return [];
    const ids = new Set<string>();
    for (const r of relationships) {
      if (r.is_bidirectional !== 1) continue;
      if (r.from_character_id === relFromChar.id) ids.add(r.to_character_id);
      if (r.to_character_id === relFromChar.id) ids.add(r.from_character_id);
    }
    return Array.from(ids);
  }, [relationships, relFromChar]);

  const normalizedDetailRels = React.useMemo(() => {
    if (!detailChar) return [];

    const seenPairKeys = new Set<string>();
    const result: Array<{
      primary: CharacterRelationship;
      isFrom: boolean;
      otherId: string;
      isBidirectional: boolean;
      reverseRel?: CharacterRelationship;
    }> = [];

    for (const r of detailRels) {
      const isFrom = r.from_character_id === detailChar.id;
      const otherId = isFrom ? r.to_character_id : r.from_character_id;
      const isBi = r.is_bidirectional === 1;

      if (isBi) {
        const pairKey =
          [detailChar.id, otherId].sort().join('__') +
          `::${r.relationship_type_id}::bi`;
        if (seenPairKeys.has(pairKey)) continue;
        seenPairKeys.add(pairKey);

        result.push({
          primary: r,
          isFrom: true,
          otherId,
          isBidirectional: true,
        });
        continue;
      }

      const oneWayPairKey = [detailChar.id, otherId].sort().join('__') + '::1way';
      const existingIdx = result.findIndex((item) => {
        if (item.isBidirectional) return false;
        const k = [detailChar.id, item.otherId].sort().join('__') + '::1way';
        return k === oneWayPairKey;
      });

      if (existingIdx >= 0) {
        const existing = result[existingIdx];
        if (existing.isFrom !== isFrom && !existing.reverseRel) {
          existing.reverseRel = r;
        }
        continue;
      }

      result.push({
        primary: r,
        isFrom,
        otherId,
        isBidirectional: false,
      });
    }

    return result;
  }, [detailChar, detailRels]);

  if (graphMode !== 'none') {
    return (
      <View style={styles.container}>
        <View style={styles.toolbar}>
          <TouchableOpacity onPress={() => setGraphMode('none')}>
            <Text style={styles.backLink}>← Quay lại danh sách</Text>
          </TouchableOpacity>
          <Text style={styles.sectionTitle}>
            {graphMode === 'single' ? 'Sơ đồ 1 nhân vật' : 'Sơ đồ toàn bộ'}
          </Text>
        </View>
        <RelationshipGraph
          mode={graphMode}
          centerCharacterId={graphCenterId}
          characters={characters}
          relationships={relationships}
          relationshipTypes={relTypes}
          onNodePress={(id) => {
            const c = characters.find((ch) => ch.id === id);
            if (c) openDetail(c);
          }}
          onPositionsChanged={load}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Text style={styles.sectionTitle}>Nhân vật ({characters.length})</Text>
        <View style={styles.toolbarRight}>
          <TouchableOpacity style={styles.smallBtn} onPress={() => setTypeModalVisible(true)}>
            <Text style={styles.smallBtnText}>Loại QH</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
            <Text style={styles.addBtnText}>+ Thêm</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.graphBtns}>
        <TouchableOpacity
          style={styles.graphBtn}
          onPress={() => {
            setGraphMode('all');
            setGraphCenterId(undefined);
          }}
        >
          <Text style={styles.graphBtnText}>Sơ đồ toàn bộ</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={characters}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        ListEmptyComponent={
          <Text style={styles.empty}>Chưa có nhân vật. Bấm + Thêm để tạo.</Text>
        }
        renderItem={({ item }) => {
          const roleLabel =
            CHARACTER_ROLES.find((r) => r.value === item.role)?.label || item.role;
          const aliases = parseAliases(item.aliases_json);
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => openDetail(item)}
              onLongPress={() => handleDeleteCharacter(item)}
            >
              <CharacterAvatar
                name={item.name}
                gender={item.gender}
                avatarUri={item.avatar_uri}
                size={48}
              />
              <View style={styles.cardBody}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardName}>{item.name}</Text>
                  {roleLabel ? (
                    <View style={styles.roleBadge}>
                      <Text style={styles.roleText}>{roleLabel}</Text>
                    </View>
                  ) : null}
                </View>
                {aliases.length > 0 && (
                  <Text style={styles.aliases}>{aliases.join(' • ')}</Text>
                )}
                {item.bio ? (
                  <Text style={styles.bio} numberOfLines={2}>
                    {item.bio}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <CharacterFormModal
        visible={formVisible}
        character={editingChar}
        worlds={worlds}
        allCharacters={characters}
        relationshipTypes={relTypes}
        onCreateType={handleCreateType}
        onSave={handleSaveCharacter}
        onClose={() => setFormVisible(false)}
      />

      {relFromChar && (
        <AddRelationshipModal
          visible={relModalVisible}
          fromCharacter={relFromChar}
          allCharacters={characters}
          relationshipTypes={relTypes}
          reverseOneWayTargetIds={reverseOneWayTargetIds}
          existingBidirectionalTargetIds={existingBidirectionalTargetIds}
          onAdd={handleAddRel}
          onClose={() => {
            setRelModalVisible(false);
            setRelFromChar(null);
          }}
        />
      )}

      {/* Detail Modal */}
      <Modal
        visible={!!detailChar}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailChar(null)}
      >
        <KeyboardAvoidingView
          style={[styles.overlay, { paddingTop: insets.top + 24 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.detailModal,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            {detailChar && (
              <ScrollView keyboardShouldPersistTaps="handled">
                <View style={styles.detailHeader}>
                  <CharacterAvatar
                    name={detailChar.name}
                    gender={detailChar.gender}
                    avatarUri={detailChar.avatar_uri}
                    size={64}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.detailName}>{detailChar.name}</Text>
                    {detailChar.age_text ? (
                      <Text style={styles.detailMeta}>{detailChar.age_text}</Text>
                    ) : null}
                  </View>
                </View>

                {detailChar.appearance ? (
                  <Text style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Ngoại hình: </Text>
                    {detailChar.appearance}
                  </Text>
                ) : null}
                {detailChar.personality ? (
                  <Text style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Tính cách: </Text>
                    {detailChar.personality}
                  </Text>
                ) : null}
                {detailChar.motivation ? (
                  <Text style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Động cơ: </Text>
                    {detailChar.motivation}
                  </Text>
                ) : null}
                {detailChar.bio ? (
                  <Text style={styles.detailBio}>{detailChar.bio}</Text>
                ) : null}

                <View style={styles.detailActions}>
                  <TouchableOpacity
                    style={styles.detailBtn}
                    onPress={() => {
                      const target = detailChar;
                      setDetailChar(null);
                      openEdit(target);
                    }}
                  >
                    <Text style={styles.detailBtnText}>Sửa</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.detailBtn}
                    onPress={() => openAddRel(detailChar)}
                  >
                    <Text style={styles.detailBtnText}>+ Quan hệ</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.detailBtn}
                    onPress={() => {
                      setGraphCenterId(detailChar.id);
                      setGraphMode('single');
                      setDetailChar(null);
                    }}
                  >
                    <Text style={styles.detailBtnText}>Sơ đồ</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.relTitle}>Mối quan hệ</Text>
                {normalizedDetailRels.length === 0 ? (
                  <Text style={styles.empty}>Chưa có quan hệ nào</Text>
                ) : (
                  normalizedDetailRels.map(
                    ({ primary, isFrom, otherId, isBidirectional, reverseRel }) => {
                      const relTypeObj = relTypes.find(
                        (t) => t.id === primary.relationship_type_id
                      );
                      const hasInverse = Boolean(relTypeObj?.inverse_label?.trim());
                      const label = isBidirectional
                        ? getTypeLabel(primary.relationship_type_id, false)
                        : hasInverse
                          ? getTypeLabel(primary.relationship_type_id, !isFrom)
                          : getTypeLabel(primary.relationship_type_id, false);
                      const isExpanded = !!expandedRelIds[primary.id];
                      const mainLine = `${detailChar.name} (${label}) ${getCharName(otherId)}`;

                      return (
                        <TouchableOpacity
                          key={primary.id}
                          style={styles.relItem}
                          onPress={() => {
                            if (reverseRel || primary.note) {
                              setExpandedRelIds((prev) => ({
                                ...prev,
                                [primary.id]: !prev[primary.id],
                              }));
                            }
                          }}
                          onLongPress={() => handleRemoveRel(primary.id)}
                        >
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={styles.relText}>{mainLine}</Text>
                              {isBidirectional && (
                                <Text style={styles.biTag}>2 chiều</Text>
                              )}
                            </View>

                            {primary.note ? (
                              <Text style={styles.typeInverse}>Ghi chú: {primary.note}</Text>
                            ) : null}

                            {isExpanded && reverseRel && (
                              <Text style={styles.typeInverse}>
                                Chiều ngược: {getCharName(reverseRel.from_character_id)} (
                                {getTypeLabel(reverseRel.relationship_type_id, false)})
                                {reverseRel.note ? ` — ${reverseRel.note}` : ''}
                              </Text>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    }
                  )
                )}

                <TouchableOpacity
                  style={styles.closeDetail}
                  onPress={() => setDetailChar(null)}
                >
                  <Text style={styles.closeDetailText}>Đóng</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Relationship Types Manager */}
      <Modal
        visible={typeModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setTypeModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[styles.overlay, { paddingTop: insets.top + 24 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.detailModal,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <KeyboardSafeForm
              manageKeyboardInset={false}
              extraBottomSpace={28}
              autoScrollOnShow={false}
            >
              <Text style={styles.detailName}>Quản lý loại quan hệ</Text>
              <Text style={styles.hint}>
                Không có loại mặc định cứng. Bạn toàn quyền thêm / sửa / xóa.
              </Text>

              <ScrollView
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                style={{ maxHeight: 220, marginBottom: 8 }}
              >
                {relTypes.length === 0 ? (
                  <Text style={styles.empty}>Chưa có loại quan hệ nào</Text>
                ) : (
                  relTypes.map((item) => (
                    <View key={item.id} style={styles.typeRow}>
                      <View>
                        <Text style={styles.typeLabel}>{item.label}</Text>
                        {item.inverse_label ? (
                          <Text style={styles.typeInverse}>Ngược: {item.inverse_label}</Text>
                        ) : null}
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          Alert.alert('Xóa loại quan hệ', `Xóa “${item.label}”?`, [
                            { text: 'Hủy', style: 'cancel' },
                            {
                              text: 'Xóa',
                              style: 'destructive',
                              onPress: async () => {
                                await deleteRelationshipType(item.id);
                                await load();
                              },
                            },
                          ]);
                        }}
                      >
                        <Text style={styles.deleteType}>Xóa</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </ScrollView>

              <Text style={styles.label}>Thêm loại mới</Text>
              <TextInput
                style={styles.input}
                placeholder="Nhãn (vd: Bạn thân)"
                placeholderTextColor="#64748b"
                value={newTypeLabel}
                onChangeText={setNewTypeLabel}
              />
              <TextInput
                style={styles.input}
                placeholder="Nhãn ngược (tùy chọn)"
                placeholderTextColor="#64748b"
                value={newTypeInverse}
                onChangeText={setNewTypeInverse}
              />

              <Text style={styles.hint}>Gợi ý nhanh:</Text>
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                style={{ maxHeight: 36, marginBottom: 8 }}
              >
                {SUGGESTED_RELATIONSHIP_TYPES.map((s) => (
                  <TouchableOpacity
                    key={s.label}
                    style={styles.suggestChip}
                    onPress={() => {
                      setNewTypeLabel(s.label);
                      setNewTypeInverse(s.inverse_label ?? '');
                    }}
                  >
                    <Text style={styles.suggestText}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TouchableOpacity
                style={[styles.addBtn, savingType && { opacity: 0.7 }]}
                onPress={handleAddType}
                disabled={savingType}
              >
                <Text style={styles.addBtnText}>
                  {savingType ? 'Đang thêm...' : 'Thêm loại quan hệ'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.closeDetail}
                onPress={() => setTypeModalVisible(false)}
              >
                <Text style={styles.closeDetailText}>Đóng</Text>
              </TouchableOpacity>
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
    marginBottom: 10,
  },
  toolbarRight: { flexDirection: 'row', gap: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },
  addBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  smallBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallBtnText: { color: '#e2e8f0', fontWeight: '600', fontSize: 12 },
  graphBtns: { flexDirection: 'row', marginBottom: 12 },
  graphBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  graphBtnText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  backLink: { color: '#60a5fa', fontSize: 14, fontWeight: '600' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 12,
  },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardName: { fontSize: 16, fontWeight: '700', color: '#f1f5f9', flex: 1 },
  roleBadge: {
    backgroundColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roleText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  aliases: { color: '#60a5fa', fontSize: 12, marginTop: 2 },
  bio: { color: '#94a3b8', fontSize: 13, marginTop: 4, lineHeight: 18 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  detailModal: {
    flexShrink: 1,
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  detailHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  detailName: { fontSize: 20, fontWeight: '800', color: '#f8fafc' },
  detailMeta: { color: '#94a3b8', fontSize: 13, marginTop: 2 },
  detailSection: { color: '#cbd5e1', fontSize: 14, marginBottom: 6, lineHeight: 20 },
  detailLabel: { fontWeight: '700', color: '#94a3b8' },
  detailBio: { color: '#cbd5e1', fontSize: 14, lineHeight: 20, marginBottom: 12 },
  detailActions: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  detailBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  detailBtnText: { color: '#e2e8f0', fontWeight: '600', fontSize: 13 },
  relTitle: { fontSize: 15, fontWeight: '700', color: '#f8fafc', marginBottom: 8 },
  relItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    padding: 12,
    borderRadius: 8,
    marginBottom: 6,
  },
  relText: { color: '#e2e8f0', fontSize: 14, flex: 1 },
  relLabel: { color: '#94a3b8' },
  biTag: { color: '#60a5fa', fontSize: 11, fontWeight: '600' },
  closeDetail: { alignItems: 'center', marginTop: 16, padding: 12 },
  closeDetailText: { color: '#94a3b8', fontSize: 15 },
  typeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  typeLabel: { color: '#f1f5f9', fontSize: 15, fontWeight: '600' },
  typeInverse: { color: '#64748b', fontSize: 12, marginTop: 2 },
  deleteType: { color: '#f87171', fontSize: 13, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '600', color: '#94a3b8', marginTop: 12, marginBottom: 6 },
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
  hint: { color: '#64748b', fontSize: 12, marginBottom: 8 },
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
});