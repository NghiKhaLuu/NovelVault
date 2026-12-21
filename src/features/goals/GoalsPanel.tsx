import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, TextInput, Modal, Alert, Keyboard, Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getGoals, createGoal, deleteGoal, toggleGoalCompleted, getStoryWordCount, WritingGoal,
} from './goalService';
import { useTheme } from '../../core/theme/ThemeContext';
import { KeyboardSafeForm } from '../../core/ui/KeyboardSafeForm';

export default function GoalsPanel({ storyId }: { storyId: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<WritingGoal[]>([]);
  const [wordCount, setWordCount] = useState(0);
  const [visible, setVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [targetWords, setTargetWords] = useState('');
  const [deadline, setDeadline] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => setKeyboardHeight(e.endCoordinates?.height ?? 0));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const load = useCallback(async () => {
    const [goals, wc] = await Promise.all([getGoals(storyId), getStoryWordCount(storyId)]);
    setItems(goals);
    setWordCount(wc);
  }, [storyId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleCreate = async () => {
    if (!title.trim()) return;
    await createGoal({
      storyId,
      title,
      targetWords: targetWords ? parseInt(targetWords, 10) : undefined,
      deadline: deadline || undefined,
    });
    setVisible(false);
    setTitle('');
    setTargetWords('');
    setDeadline('');
    load();
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.toolbar}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Mục tiêu viết</Text>
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            Hiện tại: {wordCount.toLocaleString()} chữ
          </Text>
        </View>
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={() => setVisible(true)}>
          <Text style={styles.addText}>+ Mục tiêu</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        ListEmptyComponent={
          <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 40 }}>
            Chưa có mục tiêu nào
          </Text>
        }
        renderItem={({ item }) => {
          const progress =
            item.target_words && item.target_words > 0
              ? Math.min(100, Math.round((wordCount / item.target_words) * 100))
              : null;

          return (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={async () => {
                await toggleGoalCompleted(item.id, item.is_completed !== 1);
                load();
              }}
              onLongPress={() => {
                Alert.alert('Xóa mục tiêu', item.title, [
                  { text: 'Hủy', style: 'cancel' },
                  { text: 'Xóa', style: 'destructive', onPress: async () => { await deleteGoal(item.id); load(); } },
                ]);
              }}
            >
              <View style={styles.cardHeader}>
                <Text
                  style={[
                    styles.cardTitle,
                    { color: colors.text, flex: 1 },
                    item.is_completed === 1 && { textDecorationLine: 'line-through', color: colors.textMuted },
                  ]}
                >
                  {item.title}
                </Text>
                {item.is_completed === 1 && (
                  <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>Hoàn thành</Text>
                )}
              </View>

              {item.target_words ? (
                <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4 }}>
                  Mục tiêu: {item.target_words.toLocaleString()} chữ
                  {progress !== null ? ` • ${progress}%` : ''}
                </Text>
              ) : null}

              {item.deadline ? (
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                  Hạn: {item.deadline}
                </Text>
              ) : null}

              {progress !== null && (
                <View style={[styles.progressBg, { backgroundColor: colors.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${progress}%` }]} />
                </View>
              )}
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
        <View style={[styles.overlay, { paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0 }]}>
          <View style={[styles.modal, { backgroundColor: colors.card, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <KeyboardSafeForm extraBottomSpace={20} autoScrollOnShow={false}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Thêm mục tiêu</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                placeholder="Tên mục tiêu"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                placeholder="Số chữ mục tiêu (vd: 50000)"
                placeholderTextColor={colors.textMuted}
                value={targetWords}
                onChangeText={setTargetWords}
                keyboardType="number-pad"
              />
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                placeholder="Hạn (vd: 2026-12-31)"
                placeholderTextColor={colors.textMuted}
                value={deadline}
                onChangeText={setDeadline}
              />
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity style={[styles.btn, { backgroundColor: colors.border }]} onPress={() => setVisible(false)}>
                  <Text style={{ color: colors.text }}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} onPress={handleCreate}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Lưu</Text>
                </TouchableOpacity>
              </View>
            </KeyboardSafeForm>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  addBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  addText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: { padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1 },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  progressBg: { height: 6, borderRadius: 3, marginTop: 8, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 20, maxHeight: '88%' },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  input: { borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1 },
  btn: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
});