import { isErrorPayload } from '../messaging/message-types';
import { sendMessage } from '../messaging/send-message';
import { createSavedWordMatcher } from '../shared/saved-word-matcher';
import { isHostExcluded, type PublicSettings } from '../storage/settings-store';
import { onVocabularyChanged } from '../storage/vocabulary-change-signal';
import { startPageHighlighter, supportsHighlighting } from './page-highlighter';
import { frameHostnames } from './page-frames';
import { startSavedWordTooltip } from './saved-word-tooltip';

export interface SavedWordHighlighting {
  /** Gọi khi cài đặt có thể đã đổi. */
  sync(): void;
  stop(): void;
}

/** Bật/tắt việc tô từ theo cài đặt và giữ danh sách từ khớp với kho. Tắt thì không quét trang, không gửi message. */
export function startSavedWordHighlighting(root: HTMLElement, host: HTMLElement, getSettings: () => PublicSettings): SavedWordHighlighting {
  let running: { wordsKey: string; stop(): void } | null = null;
  let syncSeq = 0;

  function isEnabled(): boolean {
    const { highlightSavedWords, excludedDomains } = getSettings();
    return highlightSavedWords && supportsHighlighting() && !frameHostnames().some((hostname) => isHostExcluded(hostname, excludedDomains));
  }

  function turnOff(): void {
    running?.stop();
    running = null;
  }

  async function sync(): Promise<void> {
    const seq = ++syncSeq;
    if (!isEnabled()) return turnOff();
    // Tab đang ẩn sẽ đồng bộ khi được mở lại.
    if (document.hidden) return;
    const res = await sendMessage({ type: 'get-highlight-words', pageLang: document.documentElement.lang });
    if (seq !== syncSeq || isErrorPayload(res)) return;
    const wordsKey = res.words.join('\n');
    if (running?.wordsKey === wordsKey) return;
    turnOff();
    if (res.words.length === 0) return;
    const highlighter = startPageHighlighter(createSavedWordMatcher(res.words));
    const tooltip = startSavedWordTooltip(root, host, highlighter.hitTest);
    running = {
      wordsKey,
      stop() {
        tooltip.stop();
        highlighter.stop();
      },
    };
  }

  const syncNow = () => void sync();
  const syncWhenVisible = () => {
    if (!document.hidden) syncNow();
  };
  const stopListening = onVocabularyChanged(syncNow);
  document.addEventListener('visibilitychange', syncWhenVisible);
  syncNow();

  return {
    sync: syncNow,
    stop() {
      syncSeq++;
      stopListening();
      document.removeEventListener('visibilitychange', syncWhenVisible);
      turnOff();
    },
  };
}
