import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { createStory } from './storyService';
import CoverEditor from './CoverEditor';
import { STORY_STATUSES } from '../../shared/types/story';
import { CoverConfig, StoryStatus } from '../../shared/types';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';
import OptionManagerModal from '../../shared/components/OptionManagerModal';
import { listTaxonomies, TaxonomyItem } from '../taxonomy/taxonomyService';
import { GENRES } from '../../shared/types/story';

export default function CreateStoryScreen() {
  const insets = useSafeAreaInsets();
  const { session, refreshStoryCount } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState<string | null>(null);
  const [status, setStatus] = useState<StoryStatus>('draft');
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [coverConfig, setCoverConfig] = useState<CoverConfig | null>(null);
  const [showCoverEditor, setShowCoverEditor] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const genreChips: { value: string; label: string }[] =
    genreOptions.length > 0
      ? genreOptions.map((g) => ({ value: g.value, label: g.label }))
      : GENRES.map((g) => ({ value: g, label: g }));

  const isGenreSelected = (value: string, label: string) =>
    genre === value || genre === label;

  const handleCreate = async () => {
    if (loading) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Vui lòng nhập tên truyện');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const story = await createStory({
        title: trimmedTitle,
        description: description.trim(),
        genre: genre || undefined,
        status,
        coverUri,
        coverConfig,
      });

      await refreshStoryCount();
      router.replace(`/(main)/workspace/${story.id}` as never);
    } catch (e: any) {
      setError(e?.message || 'Không thể tạo truyện');
    } finally {
      setLoading(false);
    }
  };

  if (showCoverEditor) {
    return (
      <CoverEditor
        initialUri={coverUri}
        initialConfig={coverConfig ?? undefined}
        title={title.trim() || 'Tác phẩm mới'}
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
    <>
      <KeyboardSafeForm
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}
        extraBottomSpace={28}
        autoScrollOnShow={false}
        includeSafeAreaBottom
        addAndroidKeyboardPadding={false}
      >
        <Text style={styles.header}>Tạo quyển sách mới</Text>

        <TouchableOpacity
          style={styles.coverPreview}
          onPress={() => setShowCoverEditor(true)}
          activeOpacity={0.85}
        >
          {coverUri ? (
            <Image source={{ uri: coverUri }} style={styles.coverImage} />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Text style={styles.coverPlaceholderText}>+ Thêm ảnh bìa</Text>
              <Text style={styles.coverHint}>Tùy chọn • Tỷ lệ 2:3</Text>
            </View>
          )}
        </TouchableOpacity>

        <Text style={styles.label}>Tên truyện *</Text>
        <TextInput
          style={styles.input}
          placeholder="Nhập tên truyện"
          placeholderTextColor="#64748b"
          value={title}
          onChangeText={setTitle}
          maxLength={120}
          returnKeyType="next"
          onSubmitEditing={() => descRef.current?.focus()}
        />

        <Text style={styles.label}>Mô tả / Tóm tắt</Text>
        <TextInput
          ref={descRef}
          style={[styles.input, styles.textArea]}
          placeholder="Tóm tắt ngắn về cốt truyện..."
          placeholderTextColor="#64748b"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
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

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity
          style={[styles.createBtn, loading && styles.btnDisabled]}
          onPress={handleCreate}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.createBtnText}>Tạo sách & Vào không gian làm việc</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => router.back()}
          disabled={loading}
        >
          <Text style={styles.cancelText}>Hủy</Text>
        </TouchableOpacity>
      </KeyboardSafeForm>

      <OptionManagerModal
        visible={manageGenre}
        kind="genre"
        title="Quản lý thể loại"
        onClose={() => setManageGenre(false)}
        onChanged={loadGenres}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 20 },
  header: {
    fontSize: 26,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 20,
  },
  coverPreview: {
    width: 140,
    height: 210,
    borderRadius: 8,
    overflow: 'hidden',
    alignSelf: 'center',
    marginBottom: 24,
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
  coverHint: { color: '#64748b', fontSize: 11, marginTop: 4 },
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
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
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
  error: { color: '#f87171', marginBottom: 12 },
  createBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.7 },
  createBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cancelBtn: { alignItems: 'center', marginTop: 16, padding: 12 },
  cancelText: { color: '#94a3b8', fontSize: 15 },
});