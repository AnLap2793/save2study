import { collapseWhitespace } from '../shared/normalize-text';

/** Vùng chọn dài hơn giới hạn lưu nhưng không quá mức này thì chỉ dịch, không lưu. */
export const MAX_TRANSLATE_ONLY_LENGTH = 500;

/** `save`: dịch và lưu thành từ vựng. `translate-only`: câu/đoạn dài, chỉ hiện bản dịch. */
export type SelectionMode = 'save' | 'translate-only';

export interface SelectionInfo {
  text: string;
  mode: SelectionMode;
  rect: DOMRect;
  range: Range;
}

function isEditable(node: Node | null): boolean {
  const el = node?.nodeType === Node.ELEMENT_NODE ? (node as Element) : node?.parentElement;
  if (!el) return false;
  return Boolean(el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));
}

/** Phân loại text bôi đen; null nếu không nên hiện icon. Hàm thuần để test được. */
export function classifySelectionText(text: string, saveMaxLength: number): SelectionMode | null {
  // Phải có ít nhất một chữ cái (bỏ qua vùng chọn chỉ có số/ký hiệu).
  if (text.length === 0 || !/\p{L}/u.test(text)) return null;
  if (text.length <= saveMaxLength) return 'save';
  return text.length <= MAX_TRANSLATE_ONLY_LENGTH ? 'translate-only' : null;
}

/** Text đang bôi đen dù không đủ điều kiện hiện icon (vd. quá dài); rỗng nếu nằm trong ô nhập. */
export function readPlainSelectionText(): string {
  const selection = window.getSelection();
  if (!selection || isEditable(selection.anchorNode) || isEditable(document.activeElement)) return '';
  return collapseWhitespace(selection.toString());
}

/** Đọc vùng chọn hiện tại; null nếu không hợp lệ để hiện icon. */
export function readSelection(saveMaxLength: number): SelectionInfo | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;

  const text = collapseWhitespace(selection.toString());
  const mode = classifySelectionText(text, saveMaxLength);
  if (!mode) return null;

  const range = selection.getRangeAt(0);
  if (isEditable(range.startContainer) || isEditable(document.activeElement)) return null;

  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;

  return { text, mode, rect, range: range.cloneRange() };
}
