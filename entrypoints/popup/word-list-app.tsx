import { useEffect, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { sendMessage } from '../../src/messaging/send-message';
import { formatDueLabel } from '../../src/srs/review-scheduler';
import { getVocabularyDatabase, type WordEntry } from '../../src/storage/vocabulary-database';
import { loadReviewPlan } from '../../src/storage/review-repository';
import { loadSettings } from '../../src/storage/settings-store';
import { deleteWord, listWords, updateWordMeaning } from '../../src/storage/vocabulary-repository';
import { BackupReminderBanner } from './backup-reminder-banner';
import { WordListItem } from './word-list-item';

interface Summary {
  total: number;
  due: number;
  waitingNew: number;
  nextDueAt?: number;
}

/** Popup: danh sách từ đã lưu, tìm kiếm, sửa nghĩa, xóa. */
export function WordListApp() {
  const db = getVocabularyDatabase();
  const [query, setQuery] = useState('');
  const [words, setWords] = useState<WordEntry[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh(q = query) {
    try {
      setWords(await listWords(db, q));
      const plan = await loadReviewPlan(db, (await loadSettings()).newWordsPerDay);
      setSummary({ total: await db.words.count(), due: plan.words.length, waitingNew: plan.waitingNew, nextDueAt: plan.nextDueAt });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được dữ liệu');
    }
  }

  useEffect(() => {
    void refresh(query);
  }, [query]);

  async function handleDelete(word: WordEntry) {
    if (!confirm(`Xóa "${word.text}" cùng lịch ôn và ngữ cảnh? Không thể hoàn tác.`)) return;
    await deleteWord(db, word.id);
    await refresh();
    void sendMessage({ type: 'refresh-badge' });
  }

  async function handleEditMeaning(word: WordEntry, meaning: string) {
    await updateWordMeaning(db, word.id, meaning);
    await refresh();
  }

  const now = Date.now();
  const waitingText = summary && summary.waitingNew > 0 ? ` · ${summary.waitingNew} từ mới đang chờ` : '';

  return (
    <main class="popup">
      <header class="popup-header">
        <h1>save2study {summary && summary.total > 0 ? <span class="muted">{summary.total} từ</span> : null}</h1>
        <button class="btn btn-small" type="button" onClick={() => void browser.runtime.openOptionsPage()}>
          Cài đặt
        </button>
      </header>
      {error && <p class="notice notice-error" role="alert">{error}</p>}

      {summary?.total === 0 && (
        <section class="empty">
          <h2>Chưa có từ nào</h2>
          <ol class="muted">
            <li>Mở một trang web và bôi đen từ bạn muốn học.</li>
            <li>Bấm icon dấu trang hiện cạnh từ đó.</li>
            <li>Từ được dịch và tự lưu vào đây.</li>
          </ol>
        </section>
      )}

      {summary && summary.total > 0 && (
        <>
          <div class="review-banner">
            {summary.due > 0 ? (
              <>
                <span>
                  <strong>{summary.due}</strong> từ cần ôn
                  <span class="muted">{waitingText}</span>
                </span>
                <button
                  class="btn btn-small btn-primary"
                  type="button"
                  onClick={() => void browser.tabs.create({ url: browser.runtime.getURL('/review.html') }).then(() => window.close())}
                >
                  Ôn tập
                </button>
              </>
            ) : (
              <span class="muted">
                Đã ôn hết{summary.nextDueAt !== undefined && ` · từ kế tiếp: ${formatDueLabel(summary.nextDueAt, now)}`}
                {waitingText}
              </span>
            )}
          </div>
          <BackupReminderBanner />
          <input
            type="search"
            placeholder="Tìm từ hoặc nghĩa…"
            aria-label="Tìm từ"
            value={query}
            onInput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
          />
          {words && words.length === 0 ? (
            <section class="empty">
              <h2>Không tìm thấy "{query}"</h2>
              <p class="muted">Thử một phần của từ, hoặc tìm theo nghĩa.</p>
            </section>
          ) : (
            <ul class="word-list">
              {words?.map((w) => (
                <WordListItem key={w.id} word={w} now={now} onDelete={() => void handleDelete(w)} onEditMeaning={(m) => void handleEditMeaning(w, m)} />
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
