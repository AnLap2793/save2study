import { formatInterval, previewNextDue, REVIEW_GRADES, type ReviewGrade, type StoredCard } from '../../src/srs/review-scheduler';

const LABELS: Record<ReviewGrade, string> = { again: 'Quên', hard: 'Khó', good: 'Được', easy: 'Dễ' };

interface Props {
  card: StoredCard;
  onGrade(grade: ReviewGrade): void;
}

/** Bốn nút chấm điểm, mỗi nút hiện khoảng thời gian tới lần ôn kế tiếp. */
export function GradeButtons({ card, onGrade }: Props) {
  const now = Date.now();
  const preview = previewNextDue(card, now);
  return (
    <div class="review-actions">
      {REVIEW_GRADES.map((grade, i) => (
        <button key={grade} class={`btn grade-${grade}`} type="button" onClick={() => onGrade(grade)}>
          <span>
            <kbd>{i + 1}</kbd> {LABELS[grade]}
          </span>
          <small>{formatInterval(preview[grade] - now)}</small>
        </button>
      ))}
    </div>
  );
}
