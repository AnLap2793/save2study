import type { WordMatch } from '../shared/saved-word-matcher';

const HIGHLIGHT_NAME = 'save2study-saved-word';
/** Trang dài vô tận hoặc từ quá phổ biến: dừng ở mức này để trang không bị chậm. */
const MAX_HIGHLIGHTS = 3000;
/** Chừa lại chút thời gian rảnh cho trình duyệt trong mỗi lượt quét. */
const MIN_IDLE_MS = 2;
const IDLE_TIMEOUT_MS = 2000;

/** Không tô trong mã nguồn, ô nhập, vùng soạn thảo và UI của chính extension. */
const SKIPPED_SELECTOR =
  'script, style, noscript, textarea, input, select, code, kbd, samp, save2study-ui, [contenteditable]:not([contenteditable="false"])';

const HIGHLIGHT_CSS = `@media screen {
  ::highlight(${HIGHLIGHT_NAME}) { background-color: rgba(37, 99, 235, 0.16); text-decoration: underline 2px rgba(37, 99, 235, 0.7); }
}`;

interface PlacedMatch {
  word: string;
  range: StaticRange;
}

export interface HighlightHit {
  word: string;
  rect: DOMRect;
}

export interface PageHighlighter {
  /** Từ được tô nằm dưới điểm này trên màn hình. */
  hitTest(x: number, y: number): HighlightHit | null;
  stop(): void;
}

export function supportsHighlighting(): boolean {
  return typeof Highlight !== 'undefined' && typeof CSS !== 'undefined' && 'highlights' in CSS;
}

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  if (typeof document.caretPositionFromPoint === 'function') {
    const caret = document.caretPositionFromPoint(x, y);
    return caret && { node: caret.offsetNode, offset: caret.offset };
  }
  const range = document.caretRangeFromPoint(x, y);
  return range && { node: range.startContainer, offset: range.startOffset };
}

/**
 * Tô các từ đã lưu bằng CSS Custom Highlight API: chỉ đánh dấu vùng chữ, không sửa DOM nên không làm hỏng trang.
 * Quét theo từng lượt lúc trình duyệt rảnh, rồi theo dõi phần nội dung thay đổi.
 */
export function startPageHighlighter(findMatches: (text: string) => WordMatch[]): PageHighlighter {
  const highlight = new Highlight();
  const placed = new WeakMap<Node, PlacedMatch[]>();
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(HIGHLIGHT_CSS);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  CSS.highlights.set(HIGHLIGHT_NAME, highlight);

  /** Phần trang chờ quét: nội dung mới, nội dung đổi, và nội dung đã gỡ (để bỏ đánh dấu). */
  const dirtyRoots = new Set<Node>();
  let walker: Iterator<Text> | null = null;
  let idleId = 0;

  function clearNode(node: Text): void {
    for (const { range } of placed.get(node) ?? []) highlight.delete(range);
    placed.delete(node);
  }

  function scanNode(node: Text): void {
    clearNode(node);
    if (!node.isConnected || highlight.size >= MAX_HIGHLIGHTS) return;
    const matches = findMatches(node.data).map(({ word, index, length }) => ({
      word,
      range: new StaticRange({ startContainer: node, startOffset: index, endContainer: node, endOffset: index + length }),
    }));
    if (matches.length === 0) return;
    placed.set(node, matches);
    for (const { range } of matches) highlight.add(range);
  }

  function* textNodesIn(root: Node): Generator<Text> {
    if (root instanceof Text) {
      if (!root.parentElement?.closest(SKIPPED_SELECTOR)) yield root;
      return;
    }
    if (!(root instanceof Element) || root.closest(SKIPPED_SELECTOR)) return;
    const tree = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) => {
      if (node instanceof Text) return NodeFilter.FILTER_ACCEPT;
      return (node as Element).matches(SKIPPED_SELECTOR) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
    });
    while (tree.nextNode()) yield tree.currentNode as Text;
  }

  function work(deadline: IdleDeadline): void {
    idleId = 0;
    // Hết hạn chờ mà trình duyệt vẫn bận: làm một lượt ngắn để không bị bỏ đói.
    const forcedUntil = deadline.didTimeout ? performance.now() + 8 : 0;
    while (deadline.timeRemaining() > MIN_IDLE_MS || performance.now() < forcedUntil) {
      if (!walker) {
        const [root] = dirtyRoots;
        if (!root) return;
        dirtyRoots.delete(root);
        walker = textNodesIn(root);
      }
      const next = walker.next();
      if (next.done) walker = null;
      else scanNode(next.value);
    }
    schedule();
  }

  function schedule(): void {
    if (idleId === 0 && (walker || dirtyRoots.size > 0)) idleId = requestIdleCallback(work, { timeout: IDLE_TIMEOUT_MS });
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') dirtyRoots.add(record.target);
      record.addedNodes.forEach((node) => dirtyRoots.add(node));
      record.removedNodes.forEach((node) => dirtyRoots.add(node));
    }
    schedule();
  });
  // Theo dõi từ gốc tài liệu: có trang thay cả <body> khi chuyển trang.
  observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
  dirtyRoots.add(document.body);
  schedule();

  return {
    hitTest(x, y) {
      const caret = caretAt(x, y);
      const hit = caret && placed.get(caret.node)?.find(({ range }) => caret.offset >= range.startOffset && caret.offset <= range.endOffset);
      if (!hit) return null;
      const range = document.createRange();
      try {
        range.setStart(hit.range.startContainer, hit.range.startOffset);
        range.setEnd(hit.range.endContainer, hit.range.endOffset);
      } catch {
        // Text vừa ngắn lại mà chưa quét lại kịp.
        return null;
      }
      // Trình duyệt trả về vị trí chữ gần nhất, kể cả khi chuột nằm ở khoảng trống cạnh đó.
      const rect = [...range.getClientRects()].find((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
      return rect ? { word: hit.word, rect } : null;
    },
    stop() {
      observer.disconnect();
      if (idleId !== 0) cancelIdleCallback(idleId);
      highlight.clear();
      CSS.highlights.delete(HIGHLIGHT_NAME);
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
    },
  };
}
