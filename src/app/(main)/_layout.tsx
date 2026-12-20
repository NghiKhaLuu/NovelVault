import React, { useEffect } from 'react';
import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../features/auth/AuthContext';

/**
 * Bảo vệ toàn bộ nhóm (main):
 * - Chưa đăng nhập → đá về login
 * - Cần App Lock mà chưa unlock → đá về lock
 */
export default function MainLayout() {
  const { isLoading, isAuthenticated, needsAppLock, isUnlocked } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (needsAppLock && !isUnlocked) {
    return <Redirect href="/(auth)/lock" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0f172a' },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="stories/index" />
      <Stack.Screen name="stories/create" />
      <Stack.Screen name="workspace/[storyId]" />
    </Stack>
  );
}