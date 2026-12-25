import { collapseWhitespace } from '../shared/normalize-text';

/** Tính cả dấu "…"; background cũng cắt ở mức này, dài hơn thì câu đã lưu không còn khớp câu đang hiện. */
const MAX_SENTENCE_LENGTH = 300;

const BLOCK_TAGS = new Set([
  'P', 'LI', 'DIV', 'TD', 'TH', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE',
  'ARTICLE', 'SECTION', 'DD', 'DT', 'PRE', 'FIGCAPTION', 'CAPTION', 'LABEL', 'BODY',
]);

/**
 * Chọn câu chứa vị trí `offset` trong `text`. Hàm thuần để test được.
 * Câu dài hơn giới hạn bị cắt quanh vùng chọn.
 */
export function pickSentenceAt(rawText: string, offset: number, selectedLength: number, locale?: string): string {
  // textContent chứa xuống dòng của mã nguồn HTML, mà Segmenter coi là hết câu.
  // Thay từng ký tự trắng bằng dấu cách (giữ nguyên độ dài để offset không lệch).
  const text = rawText.replace(/\s/g, ' ');
  let sentence = text;
  let sentenceStart = 0;

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(locale, { granularity: 'sentence' });
    for (const seg of segmenter.segment(text)) {
      if (offset >= seg.index && offset < seg.index + seg.segment.length) {
        sentence = seg.segment;
        sentenceStart = seg.index;
        break;
      }
    }
  }

  if (sentence.length > MAX_SENTENCE_LENGTH) {
    // Lấy một cửa sổ quanh vùng chọn để câu vẫn chứa từ đó.
    const localOffset = offset - sentenceStart;
    const windowLength = MAX_SENTENCE_LENGTH - 2;
    const padding = Math.max(0, Math.floor((windowLength - selectedLength) / 2));
    const from = Math.max(0, localOffset - padding);
    const to = from + windowLength;
    sentence = `${from > 0 ? '…' : ''}${sentence.slice(from, to)}${to < sentence.length ? '…' : ''}`;
  }
  return collapseWhitespace(sentence);
}

function findBlockAncestor(node: Node): Element {
  let current: Node | null = node.nodeType === Node.ELEMENT_NODE ? node : node.parentNode;
  while (current && current.nodeType === Node.ELEMENT_NODE) {
    if (BLOCK_TAGS.has((current as Element).tagName)) return current as Element;
    current = current.parentNode;
  }
  return document.body;
}

/** Lấy câu chứa vùng chọn từ block cha gần nhất. */
export function extractContextSentence(range: Range): string {
  const block = findBlockAncestor(range.startContainer);
  const text = block.textContent ?? '';
  if (!text) return '';

  // Độ dài text từ đầu block tới đầu vùng chọn = offset của từ trong textContent.
  const before = document.createRange();
  before.setStart(block, 0);
  before.setEnd(range.startContainer, range.startOffset);
  const offset = before.toString().length;

  return pickSentenceAt(text, offset, range.toString().length, document.documentElement.lang || undefined);
}
