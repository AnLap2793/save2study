import { createBookmarkIcon, createPassageIcon, el } from './dom-helpers';
import { positionIcon } from './popup-positioning';
import type { SelectionMode } from './selection-reader';

export const ICON_SIZE = 26;

export interface FloatingIcon {
  element: HTMLButtonElement;
  showAt(selectionRect: DOMRect, mode: SelectionMode): void;
  setSaved(saved: boolean): void;
  hide(): void;
}

const MODE_LABEL: Record<SelectionMode, string> = {
  save: 'Dịch & lưu',
  'translate-only': 'Dịch đoạn này (không lưu)',
};

export function createFloatingIcon(onActivate: () => void): FloatingIcon {
  const element = el('button', { class: 's2s-icon', type: 'button' });
  element.hidden = true;

  // Chặn mousedown để click vào icon không làm mất vùng chọn trên trang.
  element.addEventListener('mousedown', (e) => e.preventDefault());
  element.addEventListener('click', (e) => {
    e.stopPropagation();
    onActivate();
  });

  function setLabel(label: string): void {
    element.title = label;
    element.setAttribute('aria-label', label);
  }

  return {
    element,
    showAt(selectionRect, mode) {
      element.replaceChildren(mode === 'save' ? createBookmarkIcon() : createPassageIcon());
      element.dataset.mode = mode;
      element.dataset.saved = 'false';
      setLabel(MODE_LABEL[mode]);
      const { left, top } = positionIcon(selectionRect, ICON_SIZE, { width: window.innerWidth, height: window.innerHeight });
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      element.hidden = false;
    },
    setSaved(saved) {
      element.dataset.saved = String(saved);
      setLabel(saved ? 'Đã có trong danh sách — dịch & lưu ngữ cảnh mới' : MODE_LABEL.save);
    },
    hide() {
      element.hidden = true;
      element.dataset.saved = 'false';
    },
  };
}
