import { isErrorPayload } from '../messaging/message-types';
import { sendMessage } from '../messaging/send-message';
import { isHostExcluded, type PublicSettings } from '../storage/settings-store';
import { extractContextSentence } from './context-sentence-extractor';
import { createFloatingIcon } from './floating-icon';
import { createLookupSession } from './lookup-session';
import { frameHostnames } from './page-frames';
import { readSelection, type SelectionInfo } from './selection-reader';

/** Cuộn quá khoảng này thì đóng icon/thẻ vì chúng không còn nằm cạnh từ. */
const SCROLL_HIDE_THRESHOLD = 120;

export interface SelectionPopup {
  /** Hiện icon cho vùng chọn đang có; dùng khi UI vừa được dựng sau lúc người dùng bôi đen. */
  showIconForSelection(): void;
  /** Dịch ngay vùng chọn đang có, bỏ qua icon. false nếu không có vùng chọn dùng được. */
  activateSelection(): boolean;
  stop(): void;
}

/**
 * Điều phối luồng bôi đen → icon → thẻ dịch.
 * `root` là container trong shadow root; `host` là shadow host để nhận diện click vào UI của mình.
 */
export function startSelectionPopup(root: HTMLElement, host: HTMLElement, getSettings: () => PublicSettings): SelectionPopup {
  let pending: SelectionInfo | null = null;
  let scrollAnchorY = 0;
  let statusSeq = 0;
  let selectionTimer: ReturnType<typeof setTimeout> | undefined;

  const icon = createFloatingIcon(() => {
    if (pending) lookUp(pending);
  });
  const session = createLookupSession(hideAll);
  root.append(icon.element, session.element);

  function hideAll(): void {
    statusSeq++;
    pending = null;
    icon.hide();
    session.close();
  }

  function isInsideUi(event: Event): boolean {
    return event.composedPath().includes(host);
  }

  function showIconForSelection(): void {
    const settings = getSettings();
    if (frameHostnames().some((hostname) => isHostExcluded(hostname, settings.excludedDomains))) return hideAll();
    const selection = readSelection(settings.maxSelectionLength);
    if (!selection) {
      if (!session.isOpen()) hideAll();
      return;
    }
    session.close();
    pending = selection;
    scrollAnchorY = window.scrollY;
    icon.showAt(selection.rect, selection.mode);
    const seq = ++statusSeq;
    if (selection.mode === 'save') {
      void sendMessage({ type: 'get-word-status', text: selection.text }).then((res) => {
        if (seq === statusSeq && !isErrorPayload(res)) icon.setSaved(res.saved);
      });
    }
  }

  function handleSelectionEnd(event: Event): void {
    if (isInsideUi(event)) return;
    const byKeyboard = event instanceof KeyboardEvent;
    // Bàn phím chỉ tạo vùng chọn khi giữ Shift (Shift + mũi tên); bỏ qua phím khác như Esc.
    if (byKeyboard && !event.shiftKey && event.key !== 'Shift') return;
    // Đợi trình duyệt cập nhật vùng chọn sau mouseup/keyup.
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => {
      // Nhả phím tắt có Shift trong lúc thẻ đang hiện chính vùng chọn này: không được đóng thẻ.
      if (byKeyboard && session.isShowing(readSelection(getSettings().maxSelectionLength)?.text ?? '')) return;
      showIconForSelection();
    }, 0);
  }

  function lookUp(selection: SelectionInfo): void {
    // Lần nhả chuột ngay trước đó có thể chưa xử lý xong; chạy sau thì nó sẽ đóng thẻ vừa mở.
    clearTimeout(selectionTimer);
    hideAll();
    void session.start({
      mode: selection.mode,
      text: selection.text,
      rect: selection.rect,
      contextSentence: selection.mode === 'save' ? extractContextSentence(selection.range) : '',
      url: location.href,
      title: document.title,
      fallbackLang: document.documentElement.lang || undefined,
    });
  }

  function activateSelection(): boolean {
    const selection = readSelection(getSettings().maxSelectionLength);
    if (!selection) return false;
    scrollAnchorY = window.scrollY;
    lookUp(selection);
    return true;
  }

  function handlePointerDown(event: PointerEvent): void {
    if (!isInsideUi(event)) session.close();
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

  return {
    showIconForSelection,
    activateSelection,
    stop() {
      clearTimeout(selectionTimer);
      document.removeEventListener('mouseup', handleSelectionEnd, true);
      document.removeEventListener('keyup', handleSelectionEnd, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('scroll', handleScroll);
      hideAll();
    },
  };
}
