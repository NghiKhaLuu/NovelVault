import * as Updates from 'expo-updates';
import { Alert, Platform } from 'react-native';

/**
 * Kiểm tra và tải OTA update khi app khởi động (chỉ production build).
 */
export async function checkForUpdates(): Promise<void> {
  if (__DEV__) return; // Bỏ qua khi đang dev

  try {
    const update = await Updates.checkForUpdateAsync();
    if (update.isAvailable) {
      await Updates.fetchUpdateAsync();
      Alert.alert(
        'Có bản cập nhật mới',
        'Ứng dụng sẽ khởi động lại để áp dụng bản cập nhật.',
        [
          {
            text: 'Khởi động lại',
            onPress: () => Updates.reloadAsync(),
          },
        ]
      );
    }
  } catch (e) {
    console.warn('Update check failed', e);
  }
}