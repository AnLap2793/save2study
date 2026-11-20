import { collapseWhitespace } from '../shared/normalize-text';

export interface SelectionInfo {
  text: string;
  rect: DOMRect;
  range: Range;
}

function isEditable(node: Node | null): boolean {
  const el = node?.nodeType === Node.ELEMENT_NODE ? (node as Element) : node?.parentElement;
  if (!el) return false;
  return Boolean(el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));
}

/** Kiểm tra text bôi đen có đáng hiện icon không. Hàm thuần để test được. */
export function isAcceptableSelectionText(text: string, maxLength: number): boolean {
  if (text.length === 0 || text.length > maxLength) return false;
  // Phải có ít nhất một chữ cái (bỏ qua vùng chọn chỉ có số/ký hiệu).
  return /\p{L}/u.test(text);
}

/** Đọc vùng chọn hiện tại; null nếu không hợp lệ để hiện icon. */
export function readSelection(maxLength: number): SelectionInfo | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;

  const text = collapseWhitespace(selection.toString());
  if (!isAcceptableSelectionText(text, maxLength)) return null;

  const range = selection.getRangeAt(0);
  if (isEditable(range.startContainer) || isEditable(document.activeElement)) return null;

  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;

  return { text, rect, range: range.cloneRange() };
}
