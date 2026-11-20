import { createBookmarkIcon, el } from './dom-helpers';
import { positionIcon } from './popup-positioning';

export const ICON_SIZE = 26;

export interface FloatingIcon {
  element: HTMLButtonElement;
  showAt(selectionRect: DOMRect): void;
  setSaved(saved: boolean): void;
  hide(): void;
}

export function createFloatingIcon(onActivate: () => void): FloatingIcon {
  const element = el('button', { class: 's2s-icon', type: 'button', 'aria-label': 'Dịch và lưu từ', title: 'Dịch & lưu' });
  element.append(createBookmarkIcon());
  element.hidden = true;

  // Chặn mousedown để click vào icon không làm mất vùng chọn trên trang.
  element.addEventListener('mousedown', (e) => e.preventDefault());
  element.addEventListener('click', (e) => {
    e.stopPropagation();
    onActivate();
  });

  return {
    element,
    showAt(selectionRect) {
      const { left, top } = positionIcon(selectionRect, ICON_SIZE, { width: window.innerWidth, height: window.innerHeight });
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      element.hidden = false;
    },
    setSaved(saved) {
      element.dataset.saved = String(saved);
      element.title = saved ? 'Đã có trong danh sách — dịch & lưu ngữ cảnh mới' : 'Dịch & lưu';
    },
    hide() {
      element.hidden = true;
      element.dataset.saved = 'false';
    },
  };
}
