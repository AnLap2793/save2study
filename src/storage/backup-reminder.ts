import { browser } from 'wxt/browser';
import type { VocabularyDatabase } from './vocabulary-database';

const DAY_MS = 24 * 60 * 60 * 1000;
const REMIND_AFTER_MS = 14 * DAY_MS;
const SNOOZE_MS = 7 * DAY_MS;
/** Key riêng, tách khỏi `settings` để lưu cài đặt không ghi đè. */
const BACKUP_STATE_KEY = 'backupState';

export interface BackupState {
  lastExportAt?: number;
  snoozedUntil?: number;
}

export async function loadBackupState(): Promise<BackupState> {
  return ((await browser.storage.local.get(BACKUP_STATE_KEY))[BACKUP_STATE_KEY] ?? {}) as BackupState;
}

/** Ghi nhận vừa export JSON (chỉ JSON mới khôi phục được đầy đủ). */
export async function recordBackup(now = Date.now()): Promise<void> {
  await browser.storage.local.set({ [BACKUP_STATE_KEY]: { lastExportAt: now } satisfies BackupState });
}

export async function snoozeBackupReminder(now = Date.now()): Promise<void> {
  await browser.storage.local.set({ [BACKUP_STATE_KEY]: { ...(await loadBackupState()), snoozedUntil: now + SNOOZE_MS } });
}

/**
 * Có cần nhắc sao lưu không: null là chưa cần, số là số ngày từ lần sao lưu gần nhất.
 * 'unknown' là chưa ghi nhận lần nào (tính hạn từ từ đầu tiên); không nói số ngày vì người dùng
 * có thể đã export bằng bản cũ, vốn không ghi lại. Đã sao lưu thì chỉ nhắc khi có thay đổi sau đó.
 */
export async function getBackupReminder(db: VocabularyDatabase, now = Date.now()): Promise<number | 'unknown' | null> {
  const { lastExportAt, snoozedUntil } = await loadBackupState();
  if (snoozedUntil !== undefined && snoozedUntil > now) return null;
  const since = lastExportAt ?? (await db.words.orderBy('createdAt').first())?.createdAt;
  if (since === undefined || now - since < REMIND_AFTER_MS) return null;
  if (lastExportAt === undefined) return 'unknown';
  // Ôn tập không đổi `updatedAt` của từ nên phải xem cả lịch sử ôn.
  const changed =
    (await db.words.where('updatedAt').above(lastExportAt).count()) + (await db.reviewLogs.where('reviewedAt').above(lastExportAt).count());
  return changed === 0 ? null : Math.floor((now - since) / DAY_MS);
}
