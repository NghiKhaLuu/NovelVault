import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Alert,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import {
  getStoryById,
  updateStory,
  parseCoverConfig,
  Story,
} from './storyService';
import CoverEditor from './CoverEditor';
import { GENRES, STORY_STATUSES } from '../../shared/types/story';
import { CoverConfig, StoryStatus } from '../../shared/types';
import SafeHeader from '../../shared/components/SafeHeader';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';
import OptionManagerModal from '../../shared/components/OptionManagerModal';
import { listTaxonomies, TaxonomyItem } from '../taxonomy/taxonomyService';

export default function EditStoryScreen() {
  const { storyId } = useLocalSearchParams<{ storyId: string }>();
  const { session } = useAuth();

  const [, setStory] = useState<Story | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState<string | null>(null);
  const [status, setStatus] = useState<StoryStatus>('draft');
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [coverConfig, setCoverConfig] = useState<CoverConfig | null>(null);
  const [showCoverEditor, setShowCoverEditor] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [genreOptions, setGenreOptions] = useState<TaxonomyItem[]>([]);
  const [manageGenre, setManageGenre] = useState(false);

  const descRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const loadGenres = useCallback(async () => {
    try {
      const list = await listTaxonomies('genre');
      setGenreOptions(list);
    } catch {
      setGenreOptions([]);
    }
  }, []);

  useEffect(() => {
    loadGenres();
  }, [loadGenres]);

  useEffect(() => {
    if (!storyId) return;
    let active = true;
    (async () => {
      const s = await getStoryById(storyId);
      if (!active) return;
      if (s) {
        setStory(s);
        setTitle(s.title);
        setDescription(s.description || '');
        setGenre(s.genre);
        setStatus(s.status);
        setCoverUri(s.cover_uri);
        setCoverConfig(parseCoverConfig(s.cover_config_json));
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [storyId]);

  const genreChips: { value: string; label: string }[] =
    genreOptions.length > 0
      ? genreOptions.map((g) => ({ value: g.value, label: g.label }))
      : GENRES.map((g) => ({ value: g, label: g }));

  const isGenreSelected = (value: string, label: string) =>
    genre === value || genre === label;

  const handleSave = async () => {
    if (saving) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      Alert.alert('Lỗi', 'Tên truyện không được để trống');
      return;
    }
    if (!storyId) return;

    setSaving(true);
    try {
      await updateStory(storyId, {
        title: trimmedTitle,
        description: description.trim() || null,
        genre,
        status,
        cover_uri: coverUri,
        cover_config_json: coverConfig ? JSON.stringify(coverConfig) : null,
      });
      Alert.alert('Thành công', 'Đã cập nhật thông tin truyện', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể lưu');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  if (showCoverEditor) {
    return (
      <CoverEditor
        initialUri={coverUri}
        initialConfig={coverConfig ?? undefined}
        title={title.trim() || 'Tác phẩm'}
        authorName={session?.displayName || 'Tác giả'}
        onSave={(uri, config) => {
          setCoverUri(uri);
          setCoverConfig(config);
          setShowCoverEditor(false);
        }}
        onCancel={() => setShowCoverEditor(false)}
      />
    );
  }

  return (
    <View style={styles.container}>
      <SafeHeader
        title="Sửa thông tin truyện"
        onBack={() => router.back()}
        backLabel="← Hủy"
        right={
          <TouchableOpacity onPress={handleSave} disabled={saving}>
            <Text style={styles.saveHeader}>{saving ? '…' : 'Lưu'}</Text>
          </TouchableOpacity>
        }
      />

      <KeyboardSafeForm
        contentContainerStyle={styles.content}
        extraBottomSpace={32}
        autoScrollOnShow={false}
        includeSafeAreaBottom
        addAndroidKeyboardPadding={false}
      >
        <TouchableOpacity
          style={styles.coverPreview}
          onPress={() => setShowCoverEditor(true)}
          activeOpacity={0.85}
        >
          {coverUri ? (
            <Image source={{ uri: coverUri }} style={styles.coverImage} />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Text style={styles.coverPlaceholderText}>+ Đổi ảnh bìa</Text>
            </View>
          )}
        </TouchableOpacity>
        <Text style={styles.coverHint}>Chạm để chỉnh sửa ảnh bìa</Text>

        <Text style={styles.label}>Tên truyện *</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Tên truyện"
          placeholderTextColor="#64748b"
          maxLength={120}
          returnKeyType="next"
          onSubmitEditing={() => descRef.current?.focus()}
        />

        <Text style={styles.label}>Mô tả / Tóm tắt</Text>
        <TextInput
          ref={descRef}
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="Tóm tắt ngắn..."
          placeholderTextColor="#64748b"
          multiline
          textAlignVertical="top"
        />

        <View style={styles.labelRow}>
          <Text style={styles.labelInRow}>Thể loại</Text>
          <TouchableOpacity onPress={() => setManageGenre(true)}>
            <Text style={styles.manageLink}>Quản lý</Text>
          </TouchableOpacity>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.chipRow}
        >
          {genreChips.map((g) => {
            const active = isGenreSelected(g.value, g.label);
            return (
              <TouchableOpacity
                key={g.value}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setGenre(active ? null : g.value)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {g.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>Trạng thái</Text>
        <View style={styles.statusRow}>
          {STORY_STATUSES.map((s) => (
            <TouchableOpacity
              key={s.value}
              style={[styles.statusChip, status === s.value && styles.statusChipActive]}
              onPress={() => setStatus(s.value)}
            >
              <Text style={[styles.statusText, status === s.value && styles.statusTextActive]}>
                {s.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Lưu thay đổi</Text>
          )}
        </TouchableOpacity>
      </KeyboardSafeForm>

      <OptionManagerModal
        visible={manageGenre}
        kind="genre"
        title="Quản lý thể loại"
        onClose={() => setManageGenre(false)}
        onChanged={loadGenres}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  center: { justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20 },
  saveHeader: { color: '#60a5fa', fontSize: 16, fontWeight: '700' },
  coverPreview: {
    width: 140,
    height: 210,
    borderRadius: 8,
    overflow: 'hidden',
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  coverImage: { width: '100%', height: '100%' },
  coverPlaceholder: {
    flex: 1,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverPlaceholderText: { color: '#94a3b8', fontSize: 14, fontWeight: '600' },
  coverHint: {
    textAlign: 'center',
    color: '#64748b',
    fontSize: 12,
    marginTop: 8,
    marginBottom: 20,
  },
  label: { fontSize: 14, fontWeight: '600', color: '#cbd5e1', marginBottom: 8 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  labelInRow: { fontSize: 14, fontWeight: '600', color: '#cbd5e1' },
  manageLink: { color: '#60a5fa', fontSize: 13, fontWeight: '600' },
  input: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#f1f5f9',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  textArea: { minHeight: 100, paddingTop: 14 },
  chipRow: { marginBottom: 16, maxHeight: 40 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1e293b',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: { backgroundColor: '#3b82f6', borderColor: '#3b82f6' },
  chipText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  statusChipActive: { backgroundColor: '#1d4ed8', borderColor: '#3b82f6' },
  statusText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  statusTextActive: { color: '#fff' },
  saveBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});