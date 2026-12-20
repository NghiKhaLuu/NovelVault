import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';

/**
 * Placeholder màn hình Tạo sách mới.
 * Code đầy đủ + CoverEditor sẽ được cung cấp ở Bước 3.
 */
export default function CreateStoryScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tạo quyển sách mới</Text>
      <Text style={styles.subtitle}>
        (Màn hình đầy đủ + trình chỉnh sửa ảnh bìa sẽ có ở Bước 3)
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => router.replace('/(main)/stories')}
      >
        <Text style={styles.buttonText}>Quay lại Tủ sách (tạm)</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
  },
  subtitle: {
    fontSize: 15,
    color: '#94a3b8',
    marginTop: 8,
    marginBottom: 32,
  },
  button: {
    backgroundColor: '#334155',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: '600',
  },
});