import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  RefreshControl,
  Alert,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import { getStories, softDeleteStory } from './storyService';
import { Story } from '../../shared/types/story';
import { STORY_STATUSES } from '../../shared/types/story';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function StoriesScreen() {
  const { session, logout, refreshStoryCount } = useAuth();
  const [stories, setStories] = useState<Story[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const loadStories = useCallback(async () => {
    try {
      const list = await getStories();
      setStories(list);
      await refreshStoryCount();
    } catch (e) {
      console.warn(e);
    }
  }, [refreshStoryCount]);

  useFocusEffect(
    useCallback(() => {
      loadStories();
    }, [loadStories])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStories();
    setRefreshing(false);
  };

  const handleDelete = (story: Story) => {
    Alert.alert(
      'Xóa truyện',
      `Bạn có chắc muốn xóa "${story.title}"? (Có thể khôi phục sau)`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            await softDeleteStory(story.id);
            await loadStories();
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: Story }) => {
    const statusLabel =
      STORY_STATUSES.find((s) => s.value === item.status)?.label || item.status;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/(main)/workspace/${item.id}`)}
        onLongPress={() => handleDelete(item)}
        activeOpacity={0.85}
      >
        <View style={styles.coverWrap}>
          {item.cover_uri ? (
            <Image source={{ uri: item.cover_uri }} style={styles.cover} />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Text style={styles.coverLetter}>
                {item.title.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={styles.meta}>
            {item.genre || 'Chưa phân loại'} • {statusLabel}
          </Text>
          <Text style={styles.stats}>
            {item.chapter_count_cache} chương • {item.word_count_cache.toLocaleString()} chữ
          </Text>

          {/* Nút Sửa */}
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => router.push(`/(main)/stories/edit/${item.id}` as never)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.editBtnText}>Sửa thông tin / Bìa</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={styles.headerTitle}>Tủ sách</Text>
          <Text style={styles.headerSub}>
            {session?.displayName} • {stories.length} quyển
          </Text>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={stories}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Chưa có quyển sách nào</Text>
            <Text style={styles.emptySub}>Hãy tạo quyển sách đầu tiên của bạn</Text>
          </View>
        }
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/(main)/stories/create')}
        activeOpacity={0.9}
      >
        <Text style={styles.fabText}>＋</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 16,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#f8fafc' },
  headerSub: { fontSize: 14, color: '#94a3b8', marginTop: 2 },
  logoutBtn: { padding: 8 },
  logoutText: { color: '#f87171', fontSize: 14, fontWeight: '600' },
  list: { paddingHorizontal: 16, paddingBottom: 100 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  coverWrap: { width: 84, height: 126 },
  cover: { width: '100%', height: '100%' },
  coverPlaceholder: {
    flex: 1,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverLetter: { fontSize: 32, fontWeight: '800', color: '#94a3b8' },
  info: { flex: 1, padding: 12, justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: '#f1f5f9', marginBottom: 4 },
  meta: { fontSize: 13, color: '#94a3b8', marginBottom: 4 },
  stats: { fontSize: 12, color: '#64748b' },
  empty: { alignItems: 'center', marginTop: 80 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#cbd5e1' },
  emptySub: { fontSize: 14, color: '#64748b', marginTop: 8 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 32,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#3b82f6',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: { fontSize: 32, color: '#fff', marginTop: -2 },
  editBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#334155',
    borderRadius: 6,
  },
  editBtnText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
});