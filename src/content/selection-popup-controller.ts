import { isErrorPayload } from '../messaging/message-types';
import { sendMessage } from '../messaging/send-message';
import type { TranslationResult } from '../shared/translation-types';
import { isHostExcluded, type PublicSettings } from '../storage/settings-store';
import type { SaveWordResult } from '../storage/vocabulary-repository';
import { extractContextSentence } from './context-sentence-extractor';
import { createFloatingIcon } from './floating-icon';
import { readSelection, type SelectionInfo } from './selection-reader';
import { createTranslationCard } from './translation-card';

/** Cuộn quá khoảng này thì đóng icon/thẻ vì chúng không còn nằm cạnh từ. */
const SCROLL_HIDE_THRESHOLD = 120;

interface ActiveLookup {
  text: string;
  rect: DOMRect;
  contextSentence: string;
  url: string;
  title: string;
  translation: TranslationResult | null;
  saved: SaveWordResult | null;
}

/**
 * Điều phối luồng bôi đen → icon → dịch → lưu → bỏ lưu.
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
    onRetry: () => void runLookup(),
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
      icon.showAt(selection.rect);
      const seq = ++requestSeq;
      void sendMessage({ type: 'get-word-status', text: selection.text }).then((res) => {
        if (seq === requestSeq && !isErrorPayload(res)) icon.setSaved(res.saved);
      });
    }, 0);
  }

  async function activate(): Promise<void> {
    if (!pending) return;
    const selection = pending;
    pending = null;
    icon.hide();
    active = {
      text: selection.text,
      rect: selection.rect,
      contextSentence: extractContextSentence(selection.range),
      url: location.href,
      title: document.title,
      translation: null,
      saved: null,
    };
    await runLookup();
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

    card.showResult(lookup.text, lookup.translation, errorMessage, 'saving');
    card.element.focus({ preventScroll: true });
    if (!lookup.saved) await save();
    else card.setSaveState('saved');
  }

  async function save(): Promise<void> {
    const lookup = active;
    if (!lookup) return;
    card.setSaveState('saving');
    const res = await sendMessage({
      type: 'save-word',
      text: lookup.text,
      sourceLang: lookup.translation?.detectedSourceLang ?? 'auto',
      translation: lookup.translation,
      context: { sentence: lookup.contextSentence, url: lookup.url, title: lookup.title },
    });
    if (active !== lookup) return;
    lookup.saved = isErrorPayload(res) ? null : res;
    card.setSaveState(lookup.saved ? 'saved' : 'save-failed');
  }

  async function unsave(): Promise<void> {
    const lookup = active;
    if (!lookup?.saved) return;
    const res = await sendMessage({ type: 'unsave-word', saved: lookup.saved });
    if (active !== lookup || isErrorPayload(res)) return;
    lookup.saved = null;
    card.setSaveState('unsaved');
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
