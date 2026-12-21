import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../core/theme/ThemeContext';
import SafeHeader from '../../shared/components/SafeHeader';
import { createLocalFullBackup, isDriveConfigured } from '../../core/sync/driveService';
import * as Sharing from 'expo-sharing';

export default function BackupScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);

  const handleLocalBackup = async () => {
    setLoading(true);
    try {
      const { path, manifest } = await createLocalFullBackup();
      Alert.alert(
        'Sao lưu thành công',
        `Đã tạo bản sao lưu (${manifest.storyCount} truyện).\nChecksum: ${manifest.checksum.slice(0, 12)}...`,
        [
          { text: 'OK' },
          {
            text: 'Chia sẻ file',
            onPress: async () => {
              if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(path);
              }
            },
          },
        ]
      );
    } catch (e: any) {
      Alert.alert('Lỗi', e.message || 'Không thể sao lưu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeHeader title="Sao lưu & Đồng bộ" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          Sao lưu dữ liệu cục bộ an toàn. Google Drive sẽ được kích hoạt sau khi cấu hình OAuth Client ID.
        </Text>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.primary }]}
          onPress={handleLocalBackup}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnText}>Sao lưu ngay (Local)</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btnOutline, { borderColor: colors.border }]}
          onPress={async () => {
            const ok = await isDriveConfigured();
            Alert.alert(
              'Google Drive',
              ok
                ? 'Đã cấu hình Client ID – sẵn sàng kết nối.'
                : 'Chưa cấu hình GOOGLE_CLIENT_ID trong driveService.ts. Hãy làm theo hướng dẫn trong file.'
            );
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '600' }}>
            Kết nối Google Drive
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  desc: { fontSize: 14, lineHeight: 20, marginBottom: 24 },
  btn: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnOutline: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
});