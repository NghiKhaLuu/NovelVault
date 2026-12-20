import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../features/auth/AuthContext';

/**
 * Route Guard thông minh:
 * 1. Đang load → hiện spinner
 * 2. Chưa đăng nhập → /(auth)/login
 * 3. Đã đăng nhập nhưng cần App Lock và chưa unlock → hiện AppLock
 * 4. Đã unlock:
 *    - storyCount === 0 → /(main)/stories/create (Tạo sách mới)
 *    - storyCount > 0  → /(main)/stories (Tủ sách)
 */
export default function Index() {
  const {
    isLoading,
    isAuthenticated,
    needsAppLock,
    isUnlocked,
    storyCount,
  } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (needsAppLock && !isUnlocked) {
    return <Redirect href="/(auth)/lock" />;
  }

  // Đã đăng nhập + đã unlock
  if (storyCount === 0) {
    return <Redirect href="/(main)/stories/create" />;
  }

  return <Redirect href="/(main)/stories" />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
});