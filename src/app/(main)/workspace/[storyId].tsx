import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  StatusBar,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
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

type TabKey =
  | 'chapters'
  | 'outline'
  | 'timeline'
  | 'ideas'
  | 'notes'
  | 'characters'
  | 'worlds'
  | 'locations'
  | 'glossary'
  | 'goals';

type GroupKey = 'write' | 'story' | 'codex' | 'progress';

const GROUPS: {
  key: GroupKey;
  label: string;
  tabs: { key: TabKey; label: string }[];
}[] = [
  {
    key: 'write',
    label: 'Viết',
    tabs: [
      { key: 'chapters', label: 'Chương' },
      { key: 'notes', label: 'Ghi chú' },
    ],
  },
  {
    key: 'story',
    label: 'Cốt truyện',
    tabs: [
      { key: 'outline', label: 'Dàn ý' },
      { key: 'timeline', label: 'Timeline' },
      { key: 'ideas', label: 'Ý tưởng' },
    ],
  },
  {
    key: 'codex',
    label: 'Thế giới',
    tabs: [
      { key: 'characters', label: 'Nhân vật' },
      { key: 'worlds', label: 'Thiết lập' },
      { key: 'locations', label: 'Địa điểm' },
      { key: 'glossary', label: 'Thuật ngữ' },
    ],
  },
  {
    key: 'progress',
    label: 'Tiến độ',
    tabs: [{ key: 'goals', label: 'Mục tiêu' }],
  },
];

export default function WorkspaceScreen() {
  const { storyId } = useLocalSearchParams<{ storyId: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [activeGroup, setActiveGroup] = useState<GroupKey>('write');
  const [activeTab, setActiveTab] = useState<TabKey>('chapters');
  const [readingChapterId, setReadingChapterId] = useState<string | null>(null);
  const [companionOpen, setCompanionOpen] = useState(false);

  const currentGroup = GROUPS.find((g) => g.key === activeGroup) ?? GROUPS[0];

  const handleSelectGroup = (groupKey: GroupKey) => {
    setActiveGroup(groupKey);
    const group = GROUPS.find((g) => g.key === groupKey);
    if (group && !group.tabs.some((t) => t.key === activeTab)) {
      setActiveTab(group.tabs[0].key);
    }
  };

  if (!storyId) {
    return (
      <View
        style={[
          styles.center,
          { backgroundColor: colors.background, paddingTop: insets.top },
        ]}
      >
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
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingBottom: insets.bottom },
      ]}
    >
      <ExpoStatusBar style="light" />

      {/* Header chuẩn SafeArea */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            borderBottomColor: '#1e293b',
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.replace('/(main)/stories' as never)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
        >
          <Text style={{ color: colors.primary, fontWeight: '600' }} numberOfLines={1}>
            ← Tủ sách
          </Text>
        </TouchableOpacity>

        <Text
          style={[styles.headerTitle, { color: colors.text }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          Workspace
        </Text>

        <View style={styles.rightActions}>
          <TouchableOpacity
            onPress={() => setCompanionOpen(true)}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            style={styles.headerBtn}
          >
            <Text style={{ color: colors.textMuted, fontWeight: '600' }} numberOfLines={1}>
              Trợ lý
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push(`/(main)/workspace/export/${storyId}` as never)}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            style={styles.headerBtn}
          >
            <Text style={{ color: colors.primary, fontWeight: '600' }} numberOfLines={1}>
              Xuất
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tier 1: 4 nhóm chính cố định, không cần cuộn ngang */}
      <View style={[styles.groupBar, { borderBottomColor: '#1e293b' }]}>
        {GROUPS.map((group) => {
          const isActive = activeGroup === group.key;
          return (
            <TouchableOpacity
              key={group.key}
              style={[
                styles.groupTab,
                isActive && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
              ]}
              onPress={() => handleSelectGroup(group.key)}
            >
              <Text
                style={[
                  styles.groupText,
                  { color: isActive ? colors.primary : colors.textMuted },
                ]}
                numberOfLines={1}
              >
                {group.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Tier 2: Sub-tabs dạng pill gọn (chỉ hiện nếu nhóm có > 1 mục) */}
      {currentGroup.tabs.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.subTabBar}
          contentContainerStyle={styles.subTabContent}
        >
          {currentGroup.tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.subPill,
                  {
                    backgroundColor: isActive ? colors.primary : 'rgba(148,163,184,0.12)',
                  },
                ]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Text
                  style={[
                    styles.subPillText,
                    { color: isActive ? '#ffffff' : colors.textMuted },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Nội dung panel */}
      <View style={styles.content}>
        {activeTab === 'chapters' && (
          <ChaptersPanel storyId={storyId} onOpenReader={(id) => setReadingChapterId(id)} />
        )}
        {activeTab === 'characters' && <CharactersPanel storyId={storyId} />}
        {activeTab === 'ideas' && <IdeasPanel storyId={storyId} />}
        {activeTab === 'worlds' && <WorldsPanel storyId={storyId} />}
        {activeTab === 'timeline' && <TimelinePanel storyId={storyId} />}
        {activeTab === 'locations' && <LocationsPanel storyId={storyId} />}
        {activeTab === 'glossary' && <GlossaryPanel storyId={storyId} />}
        {activeTab === 'outline' && <OutlinePanel storyId={storyId} />}
        {activeTab === 'notes' && <NotesPanel storyId={storyId} />}
        {activeTab === 'goals' && <GoalsPanel storyId={storyId} />}
      </View>

      {/* Story Companion Drawer */}
      <Modal visible={companionOpen} animationType="slide" transparent>
        <View style={styles.companionOverlay}>
          <View
            style={[
              styles.companionSheet,
              {
                backgroundColor: colors.card,
                height: '75%',
                paddingBottom: insets.bottom,
              },
            ]}
          >
            <StoryCompanionDrawer
              storyId={storyId}
              onClose={() => setCompanionOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  headerBtn: {
    minHeight: 36,
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
  },
  groupBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  groupTab: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupText: {
    fontSize: 13,
    fontWeight: '700',
  },
  subTabBar: {
    maxHeight: 50,
  },
  subTabContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  subPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  subPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  companionOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  companionSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
});