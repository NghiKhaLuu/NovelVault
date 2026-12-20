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
} from 'react-native';
import { useFocusEffect } from 'expo-router';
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
  removeRelationship,
  getRelationshipsOfCharacter,
  parseAliases,
} from './characterService';
import { getWorldsByStory } from '../worlds/worldService';
import { Character, RelationshipType, CharacterRelationship } from '../../shared/types/character';
import { World } from '../../shared/types/story';
import CharacterFormModal from './CharacterFormModal';
import AddRelationshipModal from './AddRelationshipModal';
import RelationshipGraph from './RelationshipGraph';
import { CHARACTER_ROLES } from '../../shared/types/character';

interface Props {
  storyId: string;
}

export default function CharactersPanel({ storyId }: Props) {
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
  }) => {
    if (editingChar) {
      await updateCharacter(editingChar.id, {
        name: data.name,
        aliases_json: JSON.stringify(data.aliases),
        role: data.role || undefined,
        world_id: data.worldId,
        bio: data.bio,
      });
    } else {
      await createCharacter({
        storyId,
        name: data.name,
        aliases: data.aliases,
        role: data.role || undefined,
        worldId: data.worldId,
        bio: data.bio,
      });
    }
    await load();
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
    note?: string;
  }) => {
    if (!relFromChar) return;
    await addRelationship({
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
    if (!newTypeLabel.trim()) return;
    await createRelationshipType({
      storyId,
      label: newTypeLabel.trim(),
      inverseLabel: newTypeInverse.trim() || null,
    });
    setNewTypeLabel('');
    setNewTypeInverse('');
    await load();
  };

  const getTypeLabel = (typeId: string, isInverse = false) => {
    const t = relTypes.find((r) => r.id === typeId);
    if (!t) return '?';
    if (isInverse && t.inverse_label) return t.inverse_label;
    return t.label;
  };

  const getCharName = (id: string) =>
    characters.find((c) => c.id === id)?.name || '???';

  // ===== Render =====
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
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Text style={styles.sectionTitle}>Nhân vật ({characters.length})</Text>
        <View style={styles.toolbarRight}>
          <TouchableOpacity
            style={styles.smallBtn}
            onPress={() => setTypeModalVisible(true)}
          >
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
        contentContainerStyle={{ paddingBottom: 40 }}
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
            </TouchableOpacity>
          );
        }}
      />

      {/* Character Form */}
      <CharacterFormModal
        visible={formVisible}
        character={editingChar}
        worlds={worlds}
        onSave={handleSaveCharacter}
        onClose={() => setFormVisible(false)}
      />

      {/* Add Relationship */}
      {relFromChar && (
        <AddRelationshipModal
          visible={relModalVisible}
          fromCharacter={relFromChar}
          allCharacters={characters}
          relationshipTypes={relTypes}
          onAdd={handleAddRel}
          onClose={() => {
            setRelModalVisible(false);
            setRelFromChar(null);
          }}
        />
      )}

      {/* Detail Modal */}
      <Modal visible={!!detailChar} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.detailModal}>
            {detailChar && (
              <ScrollView>
                <Text style={styles.detailName}>{detailChar.name}</Text>
                {detailChar.bio ? (
                  <Text style={styles.detailBio}>{detailChar.bio}</Text>
                ) : null}

                <View style={styles.detailActions}>
                  <TouchableOpacity
                    style={styles.detailBtn}
                    onPress={() => {
                      setDetailChar(null);
                      openEdit(detailChar);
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
                {detailRels.length === 0 ? (
                  <Text style={styles.empty}>Chưa có quan hệ nào</Text>
                ) : (
                  detailRels.map((r) => {
                    const isFrom = r.from_character_id === detailChar.id;
                    const otherId = isFrom ? r.to_character_id : r.from_character_id;
                    const label = getTypeLabel(r.relationship_type_id, !isFrom);
                    return (
                      <TouchableOpacity
                        key={r.id}
                        style={styles.relItem}
                        onLongPress={() => handleRemoveRel(r.id)}
                      >
                        <Text style={styles.relText}>
                          {isFrom ? '→' : '←'} {getCharName(otherId)}{' '}
                          <Text style={styles.relLabel}>({label})</Text>
                        </Text>
                        {r.is_bidirectional === 1 && (
                          <Text style={styles.biTag}>2 chiều</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })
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
        </View>
      </Modal>

      {/* Relationship Types Manager */}
      <Modal visible={typeModalVisible} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.detailModal}>
            <Text style={styles.detailName}>Quản lý loại quan hệ</Text>

            <FlatList
              data={relTypes}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 260 }}
              renderItem={({ item }) => (
                <View style={styles.typeRow}>
                  <View>
                    <Text style={styles.typeLabel}>{item.label}</Text>
                    {item.inverse_label ? (
                      <Text style={styles.typeInverse}>
                        Ngược: {item.inverse_label}
                      </Text>
                    ) : null}
                  </View>
                  {item.is_default === 0 && (
                    <TouchableOpacity
                      onPress={() => {
                        Alert.alert('Xóa loại quan hệ', 'Xóa loại này?', [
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
                  )}
                </View>
              )}
            />

            <Text style={styles.label}>Thêm loại mới</Text>
            <TextInput
              style={styles.input}
              placeholder="Nhãn (vd: Sư đồ)"
              placeholderTextColor="#64748b"
              value={newTypeLabel}
              onChangeText={setNewTypeLabel}
            />
            <TextInput
              style={styles.input}
              placeholder="Nhãn ngược (vd: Đồ đệ/Sư phụ) – tùy chọn"
              placeholderTextColor="#64748b"
              value={newTypeInverse}
              onChangeText={setNewTypeInverse}
            />
            <TouchableOpacity style={styles.addBtn} onPress={handleAddType}>
              <Text style={styles.addBtnText}>Thêm loại quan hệ</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeDetail}
              onPress={() => setTypeModalVisible(false)}
            >
              <Text style={styles.closeDetailText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardName: { fontSize: 16, fontWeight: '700', color: '#f1f5f9', flex: 1 },
  roleBadge: {
    backgroundColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roleText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  aliases: { color: '#60a5fa', fontSize: 12, marginTop: 4 },
  bio: { color: '#94a3b8', fontSize: 13, marginTop: 6, lineHeight: 18 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  detailModal: {
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  detailName: { fontSize: 20, fontWeight: '800', color: '#f8fafc', marginBottom: 8 },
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
});