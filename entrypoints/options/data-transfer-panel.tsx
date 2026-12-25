import { useEffect, useRef, useState } from 'preact/hooks';
import { downloadJsonBackup, downloadText, exportFilename } from '../../src/data-transfer/download-export';
import { buildAnkiExport, buildCsvExport } from '../../src/data-transfer/vocabulary-export';
import { importWords, parseImportFile } from '../../src/data-transfer/vocabulary-import';
import { sendMessage } from '../../src/messaging/send-message';
import { loadBackupState } from '../../src/storage/backup-reminder';
import { getVocabularyDatabase, type WordEntry } from '../../src/storage/vocabulary-database';

type Notice = { kind: 'success' | 'error'; text: string } | null;

/** Các định dạng chỉ để dùng ở ứng dụng khác; JSON đi đường riêng vì là bản sao lưu. */
const FORMATS = {
  csv: { build: buildCsvExport, ext: 'csv', mime: 'text/csv;charset=utf-8', suffix: '' },
  anki: { build: buildAnkiExport, ext: 'txt', mime: 'text/plain;charset=utf-8', suffix: '-anki' },
} satisfies Record<string, { build: (words: WordEntry[]) => string; ext: string; mime: string; suffix: string }>;

async function downloadFormat(format: keyof typeof FORMATS): Promise<number> {
  const words = await getVocabularyDatabase().words.orderBy('createdAt').toArray();
  const { build, ext, mime, suffix } = FORMATS[format];
  if (words.length > 0) downloadText(build(words), exportFilename(ext, suffix), mime);
  return words.length;
}

/** Export JSON/CSV/Anki và import JSON. */
export function DataTransferPanel() {
  const [notice, setNotice] = useState<Notice>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [lastExportAt, setLastExportAt] = useState<number | undefined>(undefined);

  const refreshLastExport = () => void loadBackupState().then((s) => setLastExportAt(s.lastExportAt));
  useEffect(refreshLastExport, []);

  // Popup mở `options.html#data` để sao lưu. Trang vẽ sau khi tải cài đặt nên trình duyệt không tự cuộn tới được.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (location.hash === '#data') panel.current?.scrollIntoView();
  }, []);

  async function handleExport(format: 'json' | keyof typeof FORMATS) {
    try {
      const count = format === 'json' ? await downloadJsonBackup(getVocabularyDatabase()) : await downloadFormat(format);
      setNotice(count > 0 ? { kind: 'success', text: `Đã export ${count} từ.` } : { kind: 'error', text: 'Chưa có từ nào để export.' });
      refreshLastExport();
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Export thất bại' });
    }
  }

  async function handleImport(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const { words, skipped } = parseImportFile(await file.text());
      const { added, merged } = await importWords(getVocabularyDatabase(), words);
      void sendMessage({ type: 'refresh-badge' });
      const skippedText = skipped ? `, bỏ qua ${skipped} mục lỗi` : '';
      setNotice({ kind: 'success', text: `Import xong: thêm ${added} từ, gộp ${merged} từ đã có${skippedText}.` });
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Import thất bại' });
    }
  }

  return (
    <section id="data" ref={panel} class="panel">
      <h2>Dữ liệu</h2>
      <div class="data-row">
        <p class="muted">
          <strong>Sao lưu và khôi phục</strong>
          File JSON gồm mọi từ, ngữ cảnh và lịch sử ôn. Import sẽ gộp với từ đang có. Sao lưu gần nhất:{' '}
          {lastExportAt === undefined ? 'chưa có' : new Date(lastExportAt).toLocaleDateString('vi-VN')}.
        </p>
        <div class="row">
          <button class="btn" type="button" onClick={() => void handleExport('json')}>
            Export JSON
          </button>
          {/* Nút thật thay cho label bọc input ẩn, để bấm được bằng bàn phím. */}
          <button class="btn" type="button" onClick={() => fileInput.current?.click()}>
            Import JSON
          </button>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => void handleImport(e)} />
        </div>
      </div>
      <div class="data-row">
        <p class="muted">
          <strong>Dùng ở ứng dụng khác</strong>
          CSV mở bằng Excel. File Anki dùng cho Anki 2.1.54 trở lên: File → Import, chọn file .txt.
        </p>
        <div class="row">
          <button class="btn" type="button" onClick={() => void handleExport('csv')}>
            Export CSV
          </button>
          <button class="btn" type="button" onClick={() => void handleExport('anki')}>
            Export Anki
          </button>
        </div>
      </div>
      <div role="status">{notice && <p class={`notice notice-${notice.kind}`}>{notice.text}</p>}</div>
    </section>
  );
}
