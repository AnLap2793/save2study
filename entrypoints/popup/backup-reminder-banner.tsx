import { useEffect, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { getBackupReminder, snoozeBackupReminder } from '../../src/storage/backup-reminder';
import { getVocabularyDatabase } from '../../src/storage/vocabulary-database';

/** Mở mục sao lưu trong Cài đặt. Không tải file ngay tại popup: hộp thoại chọn nơi lưu có thể làm popup đóng giữa chừng. */
function openBackupSettings() {
  void browser.tabs.create({ url: browser.runtime.getURL('/options.html#data') }).then(() => window.close());
}

/** Nhắc export JSON khi đã lâu chưa sao lưu: từ chỉ nằm trong trình duyệt này, gỡ extension là mất. */
export function BackupReminderBanner() {
  const [reminder, setReminder] = useState<number | 'unknown' | null>(null);

  useEffect(() => {
    getBackupReminder(getVocabularyDatabase()).then(setReminder, (err) => console.warn('save2study: nhắc sao lưu', err));
  }, []);

  if (reminder === null) return null;

  function snooze() {
    setReminder(null);
    snoozeBackupReminder().catch((err) => console.warn('save2study: hoãn nhắc sao lưu', err));
  }

  return (
    <section class="backup-banner" aria-label="Nhắc sao lưu">
      <p>
        {reminder === 'unknown' ? 'Chưa ghi nhận bản sao lưu nào.' : `Đã ${reminder} ngày chưa sao lưu.`} Gỡ extension sẽ mất hết từ đã lưu.
      </p>
      <button class="btn btn-small" type="button" onClick={openBackupSettings}>
        Sao lưu
      </button>
      <button class="btn btn-small btn-quiet" type="button" title="Nhắc lại sau 7 ngày" onClick={snooze}>
        Để sau
      </button>
    </section>
  );
}
