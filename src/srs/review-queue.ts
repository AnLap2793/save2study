/**
 * Hàng đợi một phiên ôn. Thẻ vừa chấm mà lại đến hạn trong cửa sổ phiên
 * (vd. "Again" → 1 phút) được đưa xuống cuối hàng để gặp lại trong phiên.
 * Hàm thuần, không phụ thuộc DB, để test được.
 */
export const IN_SESSION_WINDOW_MS = 20 * 60 * 1000;

export interface QueueItem {
  id: number;
  due: number;
}

export function advanceQueue<T extends QueueItem>(queue: T[], graded: T, now: number): T[] {
  const rest = queue.filter((item) => item.id !== graded.id);
  return graded.due <= now + IN_SESSION_WINDOW_MS ? [...rest, graded] : rest;
}
