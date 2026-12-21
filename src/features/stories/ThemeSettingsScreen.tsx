import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTheme } from '../../core/theme/ThemeContext';
import { AccentColor, ThemeMode } from '../../core/theme/colors';
import SafeHeader from '../../shared/components/SafeHeader';

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Theo hệ thống' },
];

const ACCENTS: { value: AccentColor; label: string; color: string }[] = [
  { value: 'blue', label: 'Xanh dương', color: '#3b82f6' },
  { value: 'emerald', label: 'Xanh lục', color: '#10b981' },
  { value: 'violet', label: 'Tím', color: '#8b5cf6' },
  { value: 'rose', label: 'Hồng', color: '#f43f5e' },
  { value: 'amber', label: 'Hổ phách', color: '#f59e0b' },
];

export default function ThemeSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { settings, colors, setMode, setAccent, setUiFontSize, setEditorFontSize, setLineHeight } =
    useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeHeader title="Giao diện" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        <Text style={[styles.section, { color: colors.text }]}>Chế độ</Text>
        <View style={styles.row}>
          {MODES.map((m) => (
            <TouchableOpacity
              key={m.value}
              style={[
                styles.chip,
                { borderColor: colors.border, backgroundColor: colors.card },
                settings.mode === m.value && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setMode(m.value)}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: colors.textSecondary },
                  settings.mode === m.value && { color: '#fff' },
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.section, { color: colors.text }]}>Màu chủ đạo</Text>
        <View style={styles.row}>
          {ACCENTS.map((a) => (
            <TouchableOpacity
              key={a.value}
              style={[
                styles.accentDot,
                { backgroundColor: a.color },
                settings.accent === a.value && styles.accentActive,
              ]}
              onPress={() => setAccent(a.value)}
            />
          ))}
        </View>

        <Text style={[styles.section, { color: colors.text }]}>
          Cỡ chữ giao diện: {settings.uiFontSize}
        </Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setUiFontSize(Math.max(13, settings.uiFontSize - 1))}
          >
            <Text style={{ color: colors.text }}>A-</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setUiFontSize(Math.min(18, settings.uiFontSize + 1))}
          >
            <Text style={{ color: colors.text }}>A+</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.section, { color: colors.text }]}>
          Cỡ chữ soạn thảo: {settings.editorFontSize}
        </Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setEditorFontSize(Math.max(14, settings.editorFontSize - 1))}
          >
            <Text style={{ color: colors.text }}>A-</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setEditorFontSize(Math.min(22, settings.editorFontSize + 1))}
          >
            <Text style={{ color: colors.text }}>A+</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.section, { color: colors.text }]}>
          Giãn dòng: {settings.lineHeight.toFixed(2)}
        </Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setLineHeight(Math.max(1.3, settings.lineHeight - 0.1))}
          >
            <Text style={{ color: colors.text }}>-</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setLineHeight(Math.min(2.0, settings.lineHeight + 0.1))}
          >
            <Text style={{ color: colors.text }}>+</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  section: { fontSize: 16, fontWeight: '700', marginTop: 20, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  accentDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  accentActive: {
    borderWidth: 3,
    borderColor: '#fff',
  },
});