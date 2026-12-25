import type { ReviewGrade } from './review-scheduler';

/** Phần tử đang được focus: ô nhập chữ, nút loa, nút/link khác, hoặc không có gì cần phím riêng. */
export type ReviewKeyFocus = 'none' | 'text' | 'speaker' | 'control';

const GRADE_KEYS: Record<string, ReviewGrade> = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };

/**
 * Phím bấm trên trang ôn tập làm gì; null là để trình duyệt xử lý.
 * Đang gõ chữ (vd. sửa nghĩa) thì không phím nào được chấm, lật hay hoàn tác.
 * Nút hoặc link đang focus tự nhận Space/Enter, nếu không thì Enter trên nút "Khó" lại chấm "Được".
 * Riêng nút loa chỉ nhận Enter: Space vẫn lật thẻ vì focus ở lại nút loa sau khi bấm nghe bằng chuột.
 */
export function resolveReviewKey(key: string, revealed: boolean, focus: ReviewKeyFocus): 'reveal' | 'undo' | ReviewGrade | null {
  if (focus === 'text') return null;
  if (key.toLowerCase() === 'z') return 'undo';
  if (key === ' ' || key === 'Enter') {
    if (focus === 'control' || (focus === 'speaker' && key === 'Enter')) return null;
    return revealed ? 'good' : 'reveal';
  }
  return revealed ? (GRADE_KEYS[key] ?? null) : null;
}
