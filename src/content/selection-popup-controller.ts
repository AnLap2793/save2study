import { isErrorPayload } from '../messaging/message-types';
import { sendMessage } from '../messaging/send-message';
import type { TranslationResult } from '../shared/translation-types';
import { isHostExcluded, type PublicSettings } from '../storage/settings-store';
import type { SaveWordResult } from '../storage/vocabulary-repository';
import { extractContextSentence } from './context-sentence-extractor';
import { createFloatingIcon } from './floating-icon';
import { readSelection, type SelectionInfo, type SelectionMode } from './selection-reader';
import { createTranslationCard, type SaveState } from './translation-card';

/** Cuộn quá khoảng này thì đóng icon/thẻ vì chúng không còn nằm cạnh từ. */
const SCROLL_HIDE_THRESHOLD = 120;
/** Tiêu đề thẻ lúc đang dịch đoạn dài. */
const LOADING_TITLE_MAX = 80;

interface ActiveLookup {
  mode: SelectionMode;
  text: string;
  rect: DOMRect;
  contextSentence: string;
  url: string;
  title: string;
  translation: TranslationResult | null;
  sentenceTranslation?: string;
  saved: SaveWordResult | null;
}

function savedStateOf(saved: SaveWordResult): SaveState {
  return saved.isNew || saved.contextSavedAt !== undefined ? 'saved' : 'already-saved';
}

/**
 * Điều phối luồng bôi đen → icon → dịch → lưu → bỏ lưu, và chế độ chỉ dịch cho đoạn dài.
 * `root` là container trong shadow root; `host` là shadow host để nhận diện click vào UI của mình.
 */
export function startSelectionPopup(root: HTMLElement, host: HTMLElement, getSettings: () => PublicSettings): () => void {
  let pending: SelectionInfo | null = null;
  let active: ActiveLookup | null = null;
  let scrollAnchorY = 0;
  let requestSeq = 0;

  const icon = createFloatingIcon(() => void activate());
  const card = createTranslationCard({
    onUnsave: () => void unsave(),
    onResave: () => void save(),
    onRetry: () => void (active?.mode === 'translate-only' ? runPassage() : runLookup()),
    onTranslateSentence: () => void translateContextSentence(),
    onOpenOptions: () => void sendMessage({ type: 'open-options' }),
    onClose: hideAll,
  });
  root.append(icon.element, card.element);

  function hideAll(): void {
    requestSeq++;
    pending = null;
    active = null;
    icon.hide();
    card.hide();
  }

  function isInsideUi(event: Event): boolean {
    return event.composedPath().includes(host);
  }

  function handleSelectionEnd(event: Event): void {
    if (isInsideUi(event)) return;
    // Bàn phím chỉ tạo vùng chọn khi giữ Shift (Shift + mũi tên); bỏ qua phím khác như Esc.
    if (event instanceof KeyboardEvent && !event.shiftKey && event.key !== 'Shift') return;
    // Đợi trình duyệt cập nhật vùng chọn sau mouseup/keyup.
    setTimeout(() => {
      const settings = getSettings();
      if (isHostExcluded(location.hostname, settings.excludedDomains)) return hideAll();
      const selection = readSelection(settings.maxSelectionLength);
      if (!selection) {
        if (!card.isOpen()) hideAll();
        return;
      }
      card.hide();
      active = null;
      pending = selection;
      scrollAnchorY = window.scrollY;
      icon.showAt(selection.rect, selection.mode);
      const seq = ++requestSeq;
      if (selection.mode === 'save') {
        void sendMessage({ type: 'get-word-status', text: selection.text }).then((res) => {
          if (seq === requestSeq && !isErrorPayload(res)) icon.setSaved(res.saved);
        });
      }
    }, 0);
  }

  async function activate(): Promise<void> {
    if (!pending) return;
    const selection = pending;
    pending = null;
    icon.hide();
    active = {
      mode: selection.mode,
      text: selection.text,
      rect: selection.rect,
      contextSentence: selection.mode === 'save' ? extractContextSentence(selection.range) : '',
      url: location.href,
      title: document.title,
      translation: null,
      saved: null,
    };
    await (selection.mode === 'save' ? runLookup() : runPassage());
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
      fallbackLang: document.documentElement.lang || undefined,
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

  function handlePointerDown(event: PointerEvent): void {
    if (!isInsideUi(event)) {
      card.hide();
      active = null;
    }
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') hideAll();
  }

  function handleScroll(): void {
    if (Math.abs(window.scrollY - scrollAnchorY) > SCROLL_HIDE_THRESHOLD) hideAll();
  }

  document.addEventListener('mouseup', handleSelectionEnd, true);
  document.addEventListener('keyup', handleSelectionEnd, true);
  document.addEventListener('pointerdown', handlePointerDown, true);
  document.addEventListener('keydown', handleKeyDown, true);
  window.addEventListener('scroll', handleScroll, { passive: true });

  return () => {
    document.removeEventListener('mouseup', handleSelectionEnd, true);
    document.removeEventListener('keyup', handleSelectionEnd, true);
    document.removeEventListener('pointerdown', handlePointerDown, true);
    document.removeEventListener('keydown', handleKeyDown, true);
    window.removeEventListener('scroll', handleScroll);
    hideAll();
  };
}
