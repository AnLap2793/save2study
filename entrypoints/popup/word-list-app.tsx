import { useEffect, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { sendMessage } from '../../src/messaging/send-message';
import { getVocabularyDatabase, type WordEntry } from '../../src/storage/vocabulary-database';
import { countDueWords, deleteWord, listWords, updateWordMeaning } from '../../src/storage/vocabulary-repository';
import { WordListItem } from './word-list-item';

/** Popup: danh sách từ đã lưu, tìm kiếm, sửa nghĩa, xóa. */
export function WordListApp() {
  const db = getVocabularyDatabase();
  const [query, setQuery] = useState('');
  const [words, setWords] = useState<WordEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dueCount, setDueCount] = useState(0);

  async function refresh(q = query) {
    try {
      setWords(await listWords(db, q));
      setDueCount(await countDueWords(db));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được dữ liệu');
    }
  }

  useEffect(() => {
    void refresh(query);
  }, [query]);

  async function handleDelete(word: WordEntry) {
    if (!confirm(`Xóa "${word.text}" khỏi danh sách?`)) return;
    await deleteWord(db, word.id);
    await refresh();
    void sendMessage({ type: 'refresh-badge' });
  }

  async function handleEditMeaning(word: WordEntry, meaning: string) {
    await updateWordMeaning(db, word.id, meaning);
    await refresh();
  }

  return (
    <main class="popup">
      <header class="popup-header">
        <h1>save2study {words ? <span class="muted">· {words.length} từ</span> : null}</h1>
        <button class="btn btn-small" type="button" onClick={() => void browser.runtime.openOptionsPage()}>
          Cài đặt
        </button>
      </header>
      <div class="review-banner">
        <span>{dueCount > 0 ? `${dueCount} từ đến hạn ôn` : 'Không có từ nào đến hạn'}</span>
        <button
          class="btn btn-small btn-primary"
          type="button"
          disabled={dueCount === 0}
          onClick={() => void browser.tabs.create({ url: browser.runtime.getURL('/review.html') }).then(() => window.close())}
        >
          Ôn tập
        </button>
      </div>
      <input
        type="search"
        placeholder="Tìm từ hoặc nghĩa…"
        aria-label="Tìm từ"
        value={query}
        onInput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
      />
      {error && <p class="notice notice-error">{error}</p>}
      {words && words.length === 0 && (
        <p class="empty muted">
          {query ? 'Không tìm thấy từ nào.' : 'Chưa có từ nào. Bôi đen một từ trên trang web rồi bấm icon để lưu.'}
        </p>
      )}
      <ul class="word-list">
        {words?.map((w) => (
          <WordListItem key={w.id} word={w} onDelete={() => void handleDelete(w)} onEditMeaning={(m) => void handleEditMeaning(w, m)} />
        ))}
      </ul>
    </main>
  );
}
