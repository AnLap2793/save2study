export interface Point {
  left: number;
  top: number;
}

export interface Viewport {
  width: number;
  height: number;
}

interface RectLike {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const GAP = 6;
const EDGE_MARGIN = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** Icon đặt ở góc dưới-phải vùng chọn; lật lên/trái khi sát mép viewport. */
export function positionIcon(selection: RectLike, iconSize: number, viewport: Viewport): Point {
  let left = selection.right + GAP;
  let top = selection.bottom + GAP;
  if (left + iconSize > viewport.width - EDGE_MARGIN) left = selection.left - iconSize - GAP;
  if (top + iconSize > viewport.height - EDGE_MARGIN) top = selection.top - iconSize - GAP;
  return {
    left: clamp(left, EDGE_MARGIN, viewport.width - iconSize - EDGE_MARGIN),
    top: clamp(top, EDGE_MARGIN, viewport.height - iconSize - EDGE_MARGIN),
  };
}

/** Thẻ dịch mở dưới vùng chọn; không đủ chỗ thì mở phía trên. */
export function positionCard(selection: RectLike, card: { width: number; height: number }, viewport: Viewport): Point {
  const below = selection.bottom + GAP;
  const above = selection.top - card.height - GAP;
  const fitsBelow = below + card.height <= viewport.height - EDGE_MARGIN;
  const top = fitsBelow || above < EDGE_MARGIN ? below : above;
  return {
    left: clamp(selection.left, EDGE_MARGIN, viewport.width - card.width - EDGE_MARGIN),
    top: clamp(top, EDGE_MARGIN, viewport.height - card.height - EDGE_MARGIN),
  };
}
