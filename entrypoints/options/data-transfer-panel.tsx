import { useState } from 'preact/hooks';
import { buildAnkiExport, buildCsvExport, buildJsonExport } from '../../src/data-transfer/vocabulary-export';
import { importWords, parseImportFile } from '../../src/data-transfer/vocabulary-import';
import { sendMessage } from '../../src/messaging/send-message';
import { getVocabularyDatabase, type WordEntry } from '../../src/storage/vocabulary-database';

type Notice = { kind: 'success' | 'error'; text: string } | null;

const FORMATS = {
  json: { build: buildJsonExport, ext: 'json', mime: 'application/json' },
  csv: { build: buildCsvExport, ext: 'csv', mime: 'text/csv;charset=utf-8' },
  anki: { build: buildAnkiExport, ext: 'txt', mime: 'text/plain;charset=utf-8' },
} satisfies Record<string, { build: (words: WordEntry[]) => string; ext: string; mime: string }>;

function downloadText(content: string, filename: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Trì hoãn thu hồi để trình duyệt kịp bắt đầu tải.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Export JSON/CSV/Anki và import JSON. */
export function DataTransferPanel() {
  const [notice, setNotice] = useState<Notice>(null);

  async function handleExport(format: keyof typeof FORMATS) {
    const words = await getVocabularyDatabase().words.orderBy('createdAt').toArray();
    if (words.length === 0) {
      setNotice({ kind: 'error', text: 'Chưa có từ nào để export.' });
      return;
    }
    const { build, ext, mime } = FORMATS[format];
    const date = new Date().toISOString().slice(0, 10);
    const suffix = format === 'anki' ? '-anki' : '';
    downloadText(build(words), `save2study-${date}${suffix}.${ext}`, mime);
    setNotice({ kind: 'success', text: `Đã export ${words.length} từ.` });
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
    <section class="panel">
      <h2>Dữ liệu</h2>
      <p class="muted">
        JSON là bản sao lưu đầy đủ (gồm lịch ôn), import lại được. File Anki dùng cho Anki 2.1.54 trở lên: File → Import, chọn
        file .txt.
      </p>
      <div class="row">
        <button class="btn" type="button" onClick={() => void handleExport('json')}>
          Export JSON
        </button>
        <button class="btn" type="button" onClick={() => void handleExport('csv')}>
          Export CSV
        </button>
        <button class="btn" type="button" onClick={() => void handleExport('anki')}>
          Export Anki
        </button>
        <label class="btn">
          Import JSON
          <input type="file" accept="application/json,.json" hidden onChange={(e) => void handleImport(e)} />
        </label>
      </div>
      {notice && <p class={`notice notice-${notice.kind}`}>{notice.text}</p>}
    </section>
  );
}
