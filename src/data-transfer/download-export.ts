import { recordBackup } from '../storage/backup-reminder';
import type { VocabularyDatabase } from '../storage/vocabulary-database';
import { buildJsonExport } from './vocabulary-export';

export function downloadText(content: string, filename: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Trì hoãn thu hồi để trình duyệt kịp bắt đầu tải.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFilename(ext: string, suffix = ''): string {
  return `save2study-${new Date().toISOString().slice(0, 10)}${suffix}.${ext}`;
}

/** Tải bản sao lưu JSON đầy đủ và ghi nhận thời điểm sao lưu. Trả về số từ. */
export async function downloadJsonBackup(db: VocabularyDatabase): Promise<number> {
  const now = Date.now();
  const [words, logs] = await db.transaction('r', db.words, db.reviewLogs, () =>
    Promise.all([db.words.orderBy('createdAt').toArray(), db.reviewLogs.orderBy('reviewedAt').toArray()]),
  );
  if (words.length === 0) return 0;
  downloadText(buildJsonExport(words, now, logs), exportFilename('json'), 'application/json');
  await recordBackup(now);
  return words.length;
}
