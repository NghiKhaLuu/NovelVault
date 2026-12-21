import * as Crypto from 'expo-crypto';

/**
 * Tạo UUID v4 bằng expo-crypto.
 * Dùng thống nhất toàn bộ app – tuyệt đối không dùng package `uuid`.
 */
export function generateId(): string {
  return Crypto.randomUUID();
}