import { isErrorPayload } from '../messaging/message-types';
import { sendMessage } from '../messaging/send-message';
import { el } from './dom-helpers';
import type { HighlightHit } from './page-highlighter';
import { positionCard } from './popup-positioning';

/** Chuột phải dừng trên từ từng này mới hiện nghĩa, để không nhấp nháy khi lướt qua. */
const HOVER_DELAY_MS = 200;

export interface SavedWordTooltip {
  hide(): void;
  stop(): void;
}

/** Rê chuột vào từ được tô thì hiện nghĩa đã lưu. Chỉ đọc dữ liệu trên máy, không gọi provider. */
export function startSavedWordTooltip(root: HTMLElement, host: HTMLElement, hitTest: (x: number, y: number) => HighlightHit | null): SavedWordTooltip {
  const element = el('div', { class: 's2s-tip', role: 'tooltip' });
  element.hidden = true;
  root.append(element);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown: HighlightHit | null = null;
  let requestSeq = 0;

  function hide(): void {
    requestSeq++;
    clearTimeout(timer);
    shown = null;
    element.hidden = true;
  }

  async function show(x: number, y: number): Promise<void> {
    const hit = hitTest(x, y);
    if (!hit) return;
    const seq = ++requestSeq;
    const res = await sendMessage({ type: 'get-word-summary', text: hit.word });
    if (seq !== requestSeq || isErrorPayload(res) || !res.summary) return;
    element.replaceChildren(el('b', {}, [res.summary.text]), ' ', res.summary.meaning ?? 'Chưa có nghĩa');
    element.hidden = false;
    const { width, height } = element.getBoundingClientRect();
    const { left, top } = positionCard(hit.rect, { width, height }, { width: window.innerWidth, height: window.innerHeight });
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    shown = hit;
  }

  function handleMouseMove(event: MouseEvent): void {
    // Trang không được tự tạo sự kiện chuột để dò nghĩa các từ đã lưu.
    if (!event.isTrusted) return;
    const { clientX: x, clientY: y } = event;
    if (shown && x >= shown.rect.left && x <= shown.rect.right && y >= shown.rect.top && y <= shown.rect.bottom) return;
    hide();
    if (event.buttons === 0 && !event.composedPath().includes(host)) timer = setTimeout(() => void show(x, y), HOVER_DELAY_MS);
  }

  const options = { capture: true, passive: true };
  document.addEventListener('mousemove', handleMouseMove, options);
  document.addEventListener('pointerdown', hide, options);
  document.addEventListener('keydown', hide, options);
  window.addEventListener('scroll', hide, options);

  return {
    hide,
    stop() {
      hide();
      document.removeEventListener('mousemove', handleMouseMove, options);
      document.removeEventListener('pointerdown', hide, options);
      document.removeEventListener('keydown', hide, options);
      window.removeEventListener('scroll', hide, options);
      element.remove();
    },
  };
}
