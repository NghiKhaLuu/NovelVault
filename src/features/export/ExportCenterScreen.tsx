import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../core/theme/ThemeContext';
import SafeHeader from '../../shared/components/SafeHeader';
import {
  exportStoryMarkdown,
  exportStoryTxt,
  exportStoryJson,
  exportCharacters,
} from './exportService';

export default function ExportCenterScreen() {
  const { storyId } = useLocalSearchParams<{ storyId: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<any>) => {
    if (!storyId) return;
    setLoading(key);
    try {
      await fn();
    } catch (e: any) {
      Alert.alert('Lỗi xuất file', e.message || 'Không thể xuất');
    } finally {
      setLoading(null);
    }
  };

  const Item = ({
    id, title, desc, onPress,
  }: { id: string; title: string; desc: string; onPress: () => void }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      disabled={!!loading}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{title}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{desc}</Text>
      </View>
      {loading === id ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Text style={{ color: colors.primary, fontWeight: '700' }}>Xuất</Text>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeHeader title="Trung tâm Xuất file" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}>
        <Text style={[styles.section, { color: colors.text }]}>Toàn bộ truyện</Text>
        <Item
          id="md"
          title="Markdown (.md)"
          desc="Toàn bộ chương, phù hợp lưu trữ & chỉnh sửa"
          onPress={() => run('md', () => exportStoryMarkdown(storyId!))}
        />
        <Item
          id="txt"
          title="Văn bản thuần (.txt)"
          desc="Định dạng đơn giản, mở mọi nơi"
          onPress={() => run('txt', () => exportStoryTxt(storyId!))}
        />
        <Item
          id="json"
          title="Backup JSON đầy đủ"
          desc="Toàn bộ dữ liệu: chương, nhân vật, thế giới, quan hệ..."
          onPress={() => run('json', () => exportStoryJson(storyId!))}
        />

        <Text style={[styles.section, { color: colors.text }]}>Thiết lập & Nhân vật</Text>
        <Item
          id="chars"
          title="Hồ sơ nhân vật (.md)"
          desc="Danh sách nhân vật kèm tiểu sử, tính cách, động cơ"
          onPress={() => run('chars', () => exportCharacters(storyId!))}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  section: { fontSize: 16, fontWeight: '700', marginTop: 16, marginBottom: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
});