type Child = Node | string | null | undefined | false;

/**
 * Tạo element với thuộc tính và con. Text luôn đi qua text node,
 * không dùng innerHTML, nên nội dung từ trang/provider không thể chèn HTML.
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  children: Child[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function createStrokeIcon(paths: string[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

/** Icon bookmark có dấu cộng: dịch và lưu từ. */
export function createBookmarkIcon(): SVGSVGElement {
  return createStrokeIcon(['M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z', 'M12 7v6M9 10h6']);
}

/** Icon loa: nghe phát âm. */
export function createSpeakerIcon(): SVGSVGElement {
  return createStrokeIcon(['M11 5 6 9H3v6h3l5 4V5z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M18.5 5.5a9 9 0 0 1 0 13']);
}

/** Icon các dòng chữ: chỉ dịch đoạn văn, không lưu. */
export function createPassageIcon(): SVGSVGElement {
  return createStrokeIcon(['M4 6h16M4 10h16M4 14h11M4 18h7']);
}
