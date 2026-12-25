import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs';

/**
 * Trạng thái thẻ FSRS dạng lưu được trong IndexedDB và JSON export:
 * giống `Card` của ts-fsrs nhưng ngày là epoch ms.
 */
export interface StoredCard {
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  /** 0 New, 1 Learning, 2 Review, 3 Relearning */
  state: number;
  last_review?: number;
}

export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

export const REVIEW_GRADES: ReviewGrade[] = ['again', 'hard', 'good', 'easy'];

const GRADE_TO_RATING: Record<ReviewGrade, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

const scheduler = fsrs({ enable_fuzz: true });

function toCard(stored: StoredCard): Card {
  return {
    ...stored,
    due: new Date(stored.due),
    last_review: stored.last_review === undefined ? undefined : new Date(stored.last_review),
  } as Card;
}

function toStored(card: Card): StoredCard {
  const stored: StoredCard = {
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
  };
  if (card.last_review) stored.last_review = new Date(card.last_review).getTime();
  return stored;
}

/** Thẻ chưa được chấm lần nào. */
export function isNewCard(card: StoredCard): boolean {
  return card.state === State.New;
}

/** Thẻ mới, đến hạn ngay tại `now`. */
export function createNewCard(now: number): StoredCard {
  return toStored(createEmptyCard(new Date(now)));
}

/** Chấm điểm một thẻ và trả về trạng thái kế tiếp. */
export function gradeCard(card: StoredCard, grade: ReviewGrade, now: number): StoredCard {
  return toStored(scheduler.next(toCard(card), new Date(now), GRADE_TO_RATING[grade]).card);
}

/** Thời điểm đến hạn kế tiếp cho từng mức chấm, để hiện trên nút. */
export function previewNextDue(card: StoredCard, now: number): Record<ReviewGrade, number> {
  const outcomes = scheduler.repeat(toCard(card), new Date(now));
  const result = {} as Record<ReviewGrade, number>;
  for (const grade of REVIEW_GRADES) result[grade] = outcomes[GRADE_TO_RATING[grade]].card.due.getTime();
  return result;
}

/** "Đến hạn" hoặc "3 ngày nữa". */
export function formatDueLabel(due: number, now: number): string {
  return due <= now ? 'Đến hạn' : `${formatInterval(due - now)} nữa`;
}

/** "1 phút", "10 phút", "3 ngày", "2 tháng"... */
export function formatInterval(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ngày`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} tháng`;
  return `${(days / 365).toFixed(1).replace(/\.0$/, '')} năm`;
}
