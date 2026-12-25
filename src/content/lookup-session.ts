import { isErrorPayload } from '../messaging/message-types';
import { sendMessage } from '../messaging/send-message';
import type { TranslationResult } from '../shared/translation-types';
import type { SaveWordResult } from '../storage/vocabulary-repository';
import type { SelectionMode } from './selection-reader';
import { createTranslationCard, type SaveState } from './translation-card';

/** Tiêu đề thẻ lúc đang dịch đoạn dài. */
const LOADING_TITLE_MAX = 80;

export interface LookupTarget {
  mode: SelectionMode;
  text: string;
  /** Vị trí vùng chọn để đặt thẻ; null nếu thẻ nằm cố định trong trang. */
  rect: DOMRect | null;
  contextSentence: string;
  url: string;
  title: string;
  /** Ngôn ngữ để đọc từ khi provider không phát hiện được. */
  fallbackLang?: string;
}

interface ActiveLookup extends LookupTarget {
  translation: TranslationResult | null;
  sentenceTranslation?: string;
  saved: SaveWordResult | null;
}

export interface LookupSession {
  element: HTMLDivElement;
  start(target: LookupTarget): Promise<void>;
  /** Đóng thẻ và bỏ qua mọi phản hồi còn đang chờ. */
  close(): void;
  isOpen(): boolean;
  isShowing(text: string): boolean;
}

function savedStateOf(saved: SaveWordResult): SaveState {
  return saved.isNew || saved.contextSavedAt !== undefined ? 'saved' : 'already-saved';
}

/**
 * Luồng dịch → tự lưu → bỏ lưu trên một thẻ dịch, và chế độ chỉ dịch cho đoạn dài.
 * Dùng chung cho thẻ nổi trên trang web và cửa sổ tra từ.
 */
export function createLookupSession(onClose: () => void): LookupSession {
  let active: ActiveLookup | null = null;
  let requestSeq = 0;

  const card = createTranslationCard({
    onUnsave: () => void unsave(),
    onResave: () => void save(),
    onRetry: () => void run(),
    onTranslateSentence: () => void translateContextSentence(),
    onOpenOptions: () => void sendMessage({ type: 'open-options' }),
    onClose,
  });

  function run(): Promise<void> {
    return active?.mode === 'translate-only' ? runPassage() : runLookup();
  }

  /** Chế độ chỉ dịch: dịch nguyên đoạn, không lưu gì. */
  async function runPassage(): Promise<void> {
    const lookup = active;
    if (!lookup) return;
    const seq = ++requestSeq;
    const title = lookup.text.length > LOADING_TITLE_MAX ? `${lookup.text.slice(0, LOADING_TITLE_MAX)}…` : lookup.text;
    card.showLoading(title, lookup.rect);
    const res = await sendMessage({ type: 'translate-sentence', text: lookup.text });
    if (seq !== requestSeq) return;
    card.showPassageResult(lookup.text, isErrorPayload(res) ? null : res.translation, isErrorPayload(res) ? res.error.message : null);
    card.element.focus({ preventScroll: true });
  }

  /** Dịch rồi tự lưu; lỗi dịch vẫn lưu từ (chưa có nghĩa) để không mất từ người dùng muốn học. */
  async function runLookup(): Promise<void> {
    const lookup = active;
    if (!lookup) return;
    const seq = ++requestSeq;
    card.showLoading(lookup.text, lookup.rect);

    const res = await sendMessage({ type: 'translate', text: lookup.text, contextSentence: lookup.contextSentence });
    if (seq !== requestSeq) return;
    const errorMessage = isErrorPayload(res) ? res.error.message : null;
    lookup.translation = isErrorPayload(res) ? null : res.result;
    // Provider AI dịch luôn cả câu trong cùng lần gọi.
    lookup.sentenceTranslation ??= lookup.translation?.sentenceTranslation;

    card.showResult(lookup.text, lookup.translation, errorMessage, 'saving', {
      sentence: lookup.contextSentence,
      sentenceTranslation: lookup.sentenceTranslation,
      fallbackLang: lookup.fallbackLang,
    });
    card.element.focus({ preventScroll: true });
    // "Thử lại" thành công sau khi từ đã được lưu lúc chưa có nghĩa: lưu lần nữa để bổ sung nghĩa.
    if (!lookup.saved || lookup.translation) await save();
    else card.setSaveState(savedStateOf(lookup.saved));
  }

  async function save(): Promise<void> {
    const lookup = active;
    if (!lookup) return;
    card.setSaveState('saving');
    const sentWithTranslation = lookup.sentenceTranslation;
    const res = await sendMessage({
      type: 'save-word',
      text: lookup.text,
      sourceLang: lookup.translation?.detectedSourceLang ?? 'auto',
      translation: lookup.translation,
      context: { sentence: lookup.contextSentence, url: lookup.url, title: lookup.title, sentenceTranslation: sentWithTranslation },
    });
    if (active !== lookup) return;
    if (isErrorPayload(res)) {
      card.setSaveState('save-failed');
      return;
    }
    // Lần lưu bổ sung nghĩa không thêm gì để hoàn tác; giữ kết quả lần đầu để "Bỏ lưu" vẫn đúng.
    const previous = lookup.saved;
    const saved = previous?.wordId === res.wordId ? previous : res;
    lookup.saved = saved;
    card.setSaveState(savedStateOf(saved));
    // Người dùng bấm "Dịch câu" trong lúc đang lưu: ghi bổ sung bản dịch vào ngữ cảnh vừa lưu.
    if (lookup.sentenceTranslation && lookup.sentenceTranslation !== sentWithTranslation) {
      void persistSentenceTranslation(lookup);
    }
  }

  async function unsave(): Promise<void> {
    const lookup = active;
    if (!lookup?.saved) return;
    const res = await sendMessage({ type: 'unsave-word', saved: lookup.saved });
    if (active !== lookup || isErrorPayload(res)) return;
    lookup.saved = null;
    card.setSaveState('unsaved');
  }

  /** Nút "Dịch câu" (provider Google): dịch câu ngữ cảnh khi người dùng cần. */
  async function translateContextSentence(): Promise<void> {
    const lookup = active;
    if (!lookup?.contextSentence) return;
    card.setSentenceTranslation({ status: 'loading' });
    const res = await sendMessage({ type: 'translate-sentence', text: lookup.contextSentence });
    if (active !== lookup) return;
    if (isErrorPayload(res)) {
      card.setSentenceTranslation({ status: 'error', message: res.error.message });
      return;
    }
    lookup.sentenceTranslation = res.translation;
    card.setSentenceTranslation({ status: 'done', text: res.translation });
    if (lookup.saved) await persistSentenceTranslation(lookup);
  }

  async function persistSentenceTranslation(lookup: ActiveLookup): Promise<void> {
    if (!lookup.saved || !lookup.sentenceTranslation) return;
    await sendMessage({
      type: 'save-sentence-translation',
      wordId: lookup.saved.wordId,
      context: { url: lookup.url, sentence: lookup.contextSentence },
      sentenceTranslation: lookup.sentenceTranslation,
    });
  }

  return {
    element: card.element,
    start(target) {
      active = { ...target, translation: null, saved: null };
      return run();
    },
    close() {
      requestSeq++;
      active = null;
      card.hide();
    },
    isOpen: card.isOpen,
    isShowing: (text) => card.isOpen() && active?.text === text,
  };
}
