import { isNewCard, type ReviewGrade, type StoredCard } from '../srs/review-scheduler';
import type { VocabularyDatabase, WordEntry } from './vocabulary-database';

export interface ReviewPlan {
  /** Các từ cần ôn lúc này, đến hạn sớm nhất trước. */
  words: WordEntry[];
  /** Từ mới bị giữ lại vì đã đủ giới hạn trong ngày. */
  waitingNew: number;
  /** Khi nào có thêm từ để ôn, ngoài `words`; undefined nếu chưa biết. */
  nextDueAt?: number;
}

/** 0 giờ địa phương của ngày chứa `now`, cộng thêm `offsetDays` ngày. */
function startOfLocalDay(now: number, offsetDays = 0): number {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + offsetDays);
  return day.getTime();
}

/**
 * Quyết định cần ôn gì: mọi từ ôn lại đã đến hạn, và từ mới trong giới hạn mỗi ngày (lưu trước học trước).
 * Badge, popup và trang ôn tập đều dùng hàm này để số từ luôn khớp nhau.
 */
export async function loadReviewPlan(db: VocabularyDatabase, newWordsPerDay: number, now = Date.now()): Promise<ReviewPlan> {
  return db.transaction('r', db.words, db.reviewLogs, async () => {
    const due = await db.words.where('srs.due').belowOrEqual(now).sortBy('srs.due');
    const learnedToday = await db.reviewLogs
      .where('reviewedAt')
      .between(startOfLocalDay(now), startOfLocalDay(now, 1))
      .filter((log) => isNewCard(log.before))
      .count();

    let remainingNew = Math.max(0, newWordsPerDay - learnedToday);
    const words = due.filter((word) => !isNewCard(word.srs) || remainingNew-- > 0);
    const waitingNew = due.length - words.length;

    const upcoming = (await db.words.where('srs.due').above(now).first())?.srs.due;
    const tomorrow = waitingNew > 0 && newWordsPerDay > 0 ? startOfLocalDay(now, 1) : undefined;
    const candidates = [upcoming, tomorrow].filter((t) => t !== undefined);
    return { words, waitingNew, nextDueAt: candidates.length > 0 ? Math.min(...candidates) : undefined };
  });
}

/**
 * Ghi kết quả một lần ôn cùng lịch sử, trả về id để hoàn tác; undefined nếu từ đã bị xóa.
 * Không đổi `updatedAt` để danh sách từ không bị xáo trộn khi ôn.
 */
export async function saveReview(
  db: VocabularyDatabase,
  wordId: number,
  grade: ReviewGrade,
  srs: StoredCard,
  reviewedAt: number,
): Promise<number | undefined> {
  return db.transaction('rw', db.words, db.reviewLogs, async () => {
    const word = await db.words.get(wordId);
    if (!word) return undefined;
    await db.words.update(wordId, { srs });
    return db.reviewLogs.add({ wordId, reviewedAt, grade, before: word.srs });
  });
}

/** Trả thẻ về trạng thái trước lần chấm đó và xóa lịch sử của nó. Trả về từ mới nhất trong DB, hoặc undefined nếu không còn. */
export async function undoReview(db: VocabularyDatabase, logId: number): Promise<WordEntry | undefined> {
  return db.transaction('rw', db.words, db.reviewLogs, async () => {
    const log = await db.reviewLogs.get(logId);
    if (!log) return undefined;
    await db.reviewLogs.delete(logId);
    await db.words.update(log.wordId, { srs: log.before });
    return db.words.get(log.wordId);
  });
}
