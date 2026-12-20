import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import IdeasPanel from '../../../features/ideas/IdeasPanel';
import WorldsPanel from '../../../features/worlds/WorldsPanel';
import CharactersPanel from '../../../features/characters/CharactersPanel';
import ChaptersPanel from '../../../features/chapters/ChaptersPanel';
import ReaderScreen from '../../../features/reader/ReaderScreen';

const TABS = [
  { key: 'ideas', label: 'Ý tưởng' },
  { key: 'worlds', label: 'Thế giới' },
  { key: 'characters', label: 'Nhân vật' },
  { key: 'chapters', label: 'Chương' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function WorkspaceScreen() {
  const { storyId } = useLocalSearchParams<{ storyId: string }>();
  const [activeTab, setActiveTab] = useState<TabKey>('chapters');
  const [readingChapterId, setReadingChapterId] = useState<string | null>(null);

  if (!storyId) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Không tìm thấy truyện</Text>
      </View>
    );
  }

  if (readingChapterId) {
    return (
      <ReaderScreen
        chapterId={readingChapterId}
        onClose={() => setReadingChapterId(null)}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(main)/stories')}>
          <Text style={styles.back}>← Tủ sách</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Không gian làm việc</Text>
        <View style={{ width: 60 }} />
      </View>

      <View style={styles.tabBar}>
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text
              style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.content}>
        {activeTab === 'ideas' && <IdeasPanel storyId={storyId} />}
        {activeTab === 'worlds' && <WorldsPanel storyId={storyId} />}
        {activeTab === 'characters' && <CharactersPanel storyId={storyId} />}
        {activeTab === 'chapters' && (
          <ChaptersPanel
            storyId={storyId}
            onOpenReader={(id) => setReadingChapterId(id)}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  error: { color: '#f87171', fontSize: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  back: { color: '#60a5fa', fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#f8fafc' },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#3b82f6',
  },
  tabText: { fontSize: 13, color: '#94a3b8', fontWeight: '600' },
  tabTextActive: { color: '#3b82f6' },
  content: { flex: 1, padding: 16 },
});