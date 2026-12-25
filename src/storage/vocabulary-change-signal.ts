import { browser } from 'wxt/browser';

/**
 * Báo cho content script rằng danh sách từ đã đổi. Content script không đọc được IndexedDB của extension,
 * còn `storage.onChanged` tới được mọi tab mà không cần quyền `tabs`.
 */
const VOCABULARY_CHANGED_KEY = 'vocabularyChangedAt';

export async function announceVocabularyChange(now = Date.now()): Promise<void> {
  await browser.storage.local.set({ [VOCABULARY_CHANGED_KEY]: now });
}

export function onVocabularyChanged(listener: () => void): () => void {
  const handle = (changes: Record<string, unknown>, area: string) => {
    if (area === 'local' && VOCABULARY_CHANGED_KEY in changes) listener();
  };
  browser.storage.onChanged.addListener(handle);
  return () => browser.storage.onChanged.removeListener(handle);
}
