import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../../features/auth/AuthContext';

/**
 * Placeholder Tủ sách.
 * Code đầy đủ (danh sách sách, cover, menu...) sẽ được cung cấp ở Bước 3.
 */
export default function StoriesScreen() {
  const { session, logout, storyCount } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tủ sách</Text>
      <Text style={styles.subtitle}>
        Xin chào, {session?.displayName} • {storyCount} quyển sách
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => router.push('/(main)/stories/create')}
      >
        <Text style={styles.buttonText}>+ Tạo quyển sách mới</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Đăng xuất</Text>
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
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  logoutBtn: {
    marginTop: 24,
    alignItems: 'center',
    padding: 12,
  },
  logoutText: {
    color: '#f87171',
    fontSize: 15,
  },
});