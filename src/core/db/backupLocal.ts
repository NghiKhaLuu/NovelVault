import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

const BACKUP_DIR = `${FileSystem.documentDirectory}db_backups/`;

/**
 * Tạo bản sao file vault_{userId}.db trước khi chạy migration.
 * Giữ tối đa 5 bản gần nhất cho mỗi user.
 */
export async function createLocalDbSnapshot(
  userId: string,
  currentVersion: number
): Promise<string | null> {
  try {
    await FileSystem.makeDirectoryAsync(BACKUP_DIR, { intermediates: true });

    const sourceName = `vault_${userId}.db`;
    // expo-sqlite lưu file trong documentDirectory trên hầu hết platform
    const sourceUri = `${FileSystem.documentDirectory}SQLite/${sourceName}`;
    // Fallback một số phiên bản Expo
    const altSourceUri = `${FileSystem.documentDirectory}${sourceName}`;

    let source = sourceUri;
    const info = await FileSystem.getInfoAsync(sourceUri);
    if (!info.exists) {
      const altInfo = await FileSystem.getInfoAsync(altSourceUri);
      if (!altInfo.exists) {
        console.warn('[backupLocal] Không tìm thấy file DB để snapshot');
        return null;
      }
      source = altSourceUri;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupName = `vault_${userId}_v${currentVersion}_${timestamp}.db`;
    const backupUri = `${BACKUP_DIR}${backupName}`;

    await FileSystem.copyAsync({ from: source, to: backupUri });

    // Giữ tối đa 5 bản
    await pruneOldBackups(userId, 5);

    console.log('[backupLocal] Snapshot tạo thành công:', backupName);
    return backupUri;
  } catch (e) {
    console.warn('[backupLocal] Snapshot thất bại (vẫn tiếp tục migration):', e);
    return null;
  }
}

async function pruneOldBackups(userId: string, keep: number) {
  try {
    const files = await FileSystem.readDirectoryAsync(BACKUP_DIR);
    const userBackups = files
      .filter((f) => f.startsWith(`vault_${userId}_v`) && f.endsWith('.db'))
      .sort()
      .reverse();

    const toDelete = userBackups.slice(keep);
    for (const file of toDelete) {
      await FileSystem.deleteAsync(`${BACKUP_DIR}${file}`, { idempotent: true });
    }
  } catch {
    // ignore
  }
}

export async function listLocalSnapshots(userId: string): Promise<string[]> {
  try {
    const files = await FileSystem.readDirectoryAsync(BACKUP_DIR);
    return files
      .filter((f) => f.startsWith(`vault_${userId}_`) && f.endsWith('.db'))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}