import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, Modal,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../core/theme/ThemeContext';
import IdeasPanel from '../../../features/ideas/IdeasPanel';
import WorldsPanel from '../../../features/worlds/WorldsPanel';
import CharactersPanel from '../../../features/characters/CharactersPanel';
import ChaptersPanel from '../../../features/chapters/ChaptersPanel';
import TimelinePanel from '../../../features/timeline/TimelinePanel';
import ReaderScreen from '../../../features/reader/ReaderScreen';
import StoryCompanionDrawer from '../../../features/assistant/StoryCompanionDrawer';
import LocationsPanel from '../../../features/locations/LocationsPanel';
import GlossaryPanel from '../../../features/glossary/GlossaryPanel';
import OutlinePanel from '../../../features/outline/OutlinePanel';
import NotesPanel from '../../../features/notes/NotesPanel';
import GoalsPanel from '../../../features/goals/GoalsPanel';

const TABS = [
  { key: 'chapters', label: 'Chương' },
  { key: 'characters', label: 'Nhân vật' },
  { key: 'ideas', label: 'Ý tưởng' },
  { key: 'worlds', label: 'Thế giới' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'locations', label: 'Địa điểm' },
  { key: 'glossary', label: 'Thuật ngữ' },
  { key: 'outline', label: 'Dàn ý' },
  { key: 'notes', label: 'Ghi chú' },
  { key: 'goals', label: 'Mục tiêu' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function WorkspaceScreen() {
  const { storyId } = useLocalSearchParams<{ storyId: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<TabKey>('chapters');
  const [readingChapterId, setReadingChapterId] = useState<string | null>(null);
  const [companionOpen, setCompanionOpen] = useState(false);

  if (!storyId) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.danger }}>Không tìm thấy truyện</Text>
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: 8 }]}>
        <TouchableOpacity onPress={() => router.replace('/(main)/stories')}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>← Tủ sách</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          Không gian làm việc
        </Text>
        <TouchableOpacity onPress={() => setCompanionOpen(true)}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Trợ lý</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push(`/(main)/workspace/export/${storyId}`)}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Xuất</Text>
        </TouchableOpacity>
      </View>

      {/* Tab bar cuộn ngang */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabBar}
        contentContainerStyle={{ paddingHorizontal: 8 }}
      >
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.tab,
              activeTab === tab.key && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
            ]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text
              style={[
                styles.tabText,
                { color: activeTab === tab.key ? colors.primary : colors.textMuted },
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.content}>
        {activeTab === 'chapters' && (
          <ChaptersPanel storyId={storyId} onOpenReader={(id) => setReadingChapterId(id)} />
        )}
        {activeTab === 'characters' && <CharactersPanel storyId={storyId} />}
        {activeTab === 'ideas' && <IdeasPanel storyId={storyId} />}
        {activeTab === 'worlds' && <WorldsPanel storyId={storyId} />}
        {activeTab === 'timeline' && <TimelinePanel storyId={storyId} />}
        {activeTab === 'locations' && (
          <View style={styles.placeholder}>
            <Text style={{ color: colors.textMuted }}>Địa điểm – dùng pattern TimelinePanel</Text>
          </View>
        )}
        {activeTab === 'glossary' && (
          <View style={styles.placeholder}>
            <Text style={{ color: colors.textMuted }}>Thuật ngữ / Lore – dùng pattern TimelinePanel</Text>
          </View>
        )}
        {activeTab === 'outline' && (
          <View style={styles.placeholder}>
            <Text style={{ color: colors.textMuted }}>Dàn ý – dùng pattern TimelinePanel</Text>
          </View>
        )}
        {activeTab === 'notes' && (
          <View style={styles.placeholder}>
            <Text style={{ color: colors.textMuted }}>Ghi chú & Todo – dùng pattern TimelinePanel</Text>
          </View>
        )}
        {activeTab === 'goals' && (
          <View style={styles.placeholder}>
            <Text style={{ color: colors.textMuted }}>Mục tiêu viết & Thống kê – dùng pattern TimelinePanel</Text>
          </View>
        )}
        {activeTab === 'locations' && <LocationsPanel storyId={storyId} />}
        {activeTab === 'glossary' && <GlossaryPanel storyId={storyId} />}
        {activeTab === 'outline' && <OutlinePanel storyId={storyId} />}
        {activeTab === 'notes' && <NotesPanel storyId={storyId} />}
        {activeTab === 'goals' && <GoalsPanel storyId={storyId} />}
      </View>

      {/* Story Companion Drawer */}
      <Modal visible={companionOpen} animationType="slide" transparent>
        <View style={styles.companionOverlay}>
          <View style={[styles.companionSheet, { backgroundColor: colors.card, height: '75%' }]}>
            <StoryCompanionDrawer storyId={storyId} onClose={() => setCompanionOpen(false)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center', marginHorizontal: 8 },
  tabBar: { maxHeight: 44, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  tab: { paddingHorizontal: 14, paddingVertical: 12 },
  tabText: { fontSize: 13, fontWeight: '600' },
  content: { flex: 1, padding: 16 },
  placeholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  companionOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  companionSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
});