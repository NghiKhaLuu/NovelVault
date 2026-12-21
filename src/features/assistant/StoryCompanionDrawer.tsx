import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { askStoryQuestion, searchStoryContent, AssistantHit } from './storyAssistantService';
import { useTheme } from '../../core/theme/ThemeContext';

interface Props {
  storyId: string;
  onClose: () => void;
}

export default function StoryCompanionDrawer({ storyId, onClose }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState('');
  const [hits, setHits] = useState<AssistantHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0;
      if (h > 80) setKeyboardHeight(h);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    try {
      const [ans, results] = await Promise.all([
        askStoryQuestion(storyId, trimmed),
        searchStoryContent(storyId, trimmed),
      ]);
      setAnswer(ans);
      setHits(results);
    } finally {
      setLoading(false);
    }
  };

  const isKeyboardOpen = keyboardHeight > 0;
  const bottomPadding =
    Platform.OS === 'android'
      ? isKeyboardOpen
        ? keyboardHeight + 8
        : Math.max(insets.bottom, 16)
      : Math.max(insets.bottom, 16);

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        { backgroundColor: colors.card, paddingBottom: bottomPadding },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 8 : 0}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Trợ lý truyện</Text>
        <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Đóng</Text>
        </TouchableOpacity>
      </View>

      <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 8 }}>
        Hỏi về nhân vật, chương, sự kiện… (hoạt động hoàn toàn offline)
      </Text>

      <View style={styles.inputRow}>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.background,
              color: colors.text,
              borderColor: colors.border,
            },
          ]}
          placeholder="Ví dụ: Nhân vật A xuất hiện chương nào?"
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
        />
        <TouchableOpacity
          style={[
            styles.searchBtn,
            { backgroundColor: colors.primary },
            (loading || !query.trim()) && { opacity: 0.65 },
          ]}
          onPress={handleSearch}
          disabled={loading || !query.trim()}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.searchText}>Hỏi</Text>
          )}
        </TouchableOpacity>
      </View>

      {answer ? (
        <View style={[styles.answerBox, { backgroundColor: colors.background }]}>
          <Text style={{ color: colors.text, lineHeight: 22 }}>{answer}</Text>
        </View>
      ) : null}

      <FlatList
        data={hits}
        keyExtractor={(item, i) => `${item.id}-${i}`}
        style={{ marginTop: 12 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        contentContainerStyle={{ paddingBottom: 12 }}
        ListEmptyComponent={
          answer && !loading ? (
            <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 8 }}>
              Không tìm thấy đoạn trích khớp trực tiếp.
            </Text>
          ) : (
            <></>
          )
        }
        renderItem={({ item }) => (
          <View style={[styles.hit, { borderColor: colors.border }]}>
            <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
              {item.type.toUpperCase()}
            </Text>
            <Text style={{ color: colors.text, fontWeight: '600' }}>{item.title}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={2}>
              {item.snippet}
            </Text>
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 18, fontWeight: '700' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  searchBtn: { paddingHorizontal: 16, borderRadius: 10, justifyContent: 'center' },
  searchText: { color: '#fff', fontWeight: '700' },
  answerBox: { marginTop: 12, padding: 12, borderRadius: 10 },
  hit: { paddingVertical: 10, borderBottomWidth: 1 },
});