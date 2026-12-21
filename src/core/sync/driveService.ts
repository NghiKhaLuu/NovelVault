/**
 * Google Drive Backup Service (khung sẵn sàng)
 *
 * Để kích hoạt đầy đủ:
 * 1. Tạo project tại Google Cloud Console
 * 2. Bật Google Drive API
 * 3. Tạo OAuth 2.0 Client ID (Android / iOS / Web)
 * 4. Cài: npx expo install expo-auth-session expo-web-browser expo-crypto
 * 5. Điền CLIENT_ID vào dưới đây
 *
 * Hiện tại cung cấp:
 * - Giao diện & luồng backup local trước
 * - Hàm upload/download placeholder có checksum + manifest
 * - Hàng đợi sync_queue đã có trong schema v4
 */

import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import { getCurrentVault, getCurrentUserId } from '../db/vaultManager';
import { generateId } from '../id';

const GOOGLE_CLIENT_ID = ''; // ← điền Client ID của bạn
const DRIVE_FOLDER_NAME = 'NovelVault_Backups';

export interface BackupManifest {
  id: string;
  createdAt: string;
  appVersion: string;
  schemaVersion: number;
  userId: string;
  storyCount: number;
  checksum: string;
  fileName: string;
}

export async function createLocalFullBackup(): Promise<{ path: string; manifest: BackupManifest }> {
  const userId = getCurrentUserId();
  if (!userId) throw new Error('Chưa đăng nhập');

  const db = getCurrentVault();
  // Đếm số truyện
  const countRow = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM stories WHERE deleted_at IS NULL`
  );

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `novelvault_${userId.slice(0, 8)}_${timestamp}.json`;

  // Xuất toàn bộ dữ liệu quan trọng (có thể mở rộng)
  const stories = await db.getAllAsync(`SELECT * FROM stories WHERE deleted_at IS NULL`);
  const payload = {
    stories,
    // Có thể thêm chapters, characters... theo từng story nếu cần
  };

  const content = JSON.stringify(payload);
  const checksum = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    content
  );

  const manifest: BackupManifest = {
    id: generateId(),
    createdAt: new Date().toISOString(),
    appVersion: '1.0.0',
    schemaVersion: 4,
    userId,
    storyCount: countRow?.c ?? 0,
    checksum,
    fileName,
  };

  const dir = `${FileSystem.documentDirectory}backups/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const path = `${dir}${fileName}`;
  await FileSystem.writeAsStringAsync(path, JSON.stringify({ manifest, data: payload }, null, 2));

  return { path, manifest };
}

/**
 * TODO: Implement thật với Google Auth + Drive REST API
 * - signInWithGoogle()
 * - listBackups()
 * - uploadBackup(path, manifest)
 * - downloadBackup(fileId)
 * - restoreFromBackup(manifest)
 */
export async function isDriveConfigured(): Promise<boolean> {
  return GOOGLE_CLIENT_ID.length > 0;
}