import { useEffect, useRef, useState } from 'preact/hooks';
import { sendMessage } from '../../src/messaging/send-message';
import { advanceQueue } from '../../src/srs/review-queue';
import type { WordContext } from '../../src/shared/translation-types';
import { gradeCard, type ReviewGrade } from '../../src/srs/review-scheduler';
import { loadReviewPlan, saveReview, undoReview, type ReviewPlan } from '../../src/storage/review-repository';
import { loadSettings } from '../../src/storage/settings-store';
import { getVocabularyDatabase, type WordEntry } from '../../src/storage/vocabulary-database';
import { deleteWord, isSameContext, updateWordMeaning } from '../../src/storage/vocabulary-repository';

interface QueuedWord {
  id: number;
  due: number;
  word: WordEntry;
}

interface SessionState {
  /** null khi đang tải. */
  queue: QueuedWord[] | null;
  revealed: boolean;
  reviewedCount: number;
  clozeEnabled: boolean;
  /** Các lần chấm trong phiên, mới nhất ở cuối, để hoàn tác lần lượt. */
  history: { logId: number; wordId: number }[];
}

const toQueued = (word: WordEntry): QueuedWord => ({ id: word.id, due: word.srs.due, word });
const refreshBadge = () => void sendMessage({ type: 'refresh-badge' });

/** Trạng thái và thao tác của một phiên ôn: lật, chấm, hoàn tác, sửa nghĩa, xóa từ. */
export function useReviewSession() {
  const db = getVocabularyDatabase();
  const [state, setState] = useState<SessionState>({ queue: null, revealed: false, reviewedCount: 0, clozeEnabled: false, history: [] });
  const [error, setError] = useState<string | null>(null);
  /** Tình hình sau khi hết thẻ: khi nào có từ kế tiếp, còn bao nhiêu từ mới chờ. */
  const [upcoming, setUpcoming] = useState<Pick<ReviewPlan, 'nextDueAt' | 'waitingNew'> | null>(null);
  // Phím có thể tới trước khi Preact render lại: mọi thao tác đọc state mới nhất qua ref và khóa trong lúc
  // đang ghi DB, để một lần bấm không chấm hai lần (hoặc chấm nhầm thẻ cũ).
  const latest = useRef(state);
  const busy = useRef(false);

  function commit(patch: Partial<SessionState>) {
    latest.current = { ...latest.current, ...patch };
    setState(latest.current);
  }

  async function exclusive(task: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc hoặc ghi được dữ liệu');
    } finally {
      busy.current = false;
    }
  }

  async function loadPlan() {
    const { newWordsPerDay, clozeReview } = await loadSettings();
    return { ...(await loadReviewPlan(db, newWordsPerDay)), clozeReview };
  }

  const load = () =>
    exclusive(async () => {
      const plan = await loadPlan();
      setUpcoming(plan);
      commit({ queue: plan.words.map(toQueued), revealed: false, clozeEnabled: plan.clozeReview });
    });

  useEffect(() => void load(), []);

  const finished = state.queue?.length === 0;
  useEffect(() => {
    if (finished) void loadPlan().then(setUpcoming, () => setUpcoming(null));
  }, [finished]);

  function reveal() {
    if (!busy.current && latest.current.queue?.length) commit({ revealed: true });
  }

  const grade = (value: ReviewGrade) =>
    exclusive(async () => {
      const { queue, revealed, history, reviewedCount } = latest.current;
      const item = queue?.[0];
      if (!queue || !item || !revealed) return;
      const now = Date.now();
      const srs = gradeCard(item.word.srs, value, now);
      const logId = await saveReview(db, item.id, value, srs, now);
      if (logId === undefined) {
        // Từ đã bị xóa ở nơi khác (vd. popup) trong lúc đang ôn.
        commit({ queue: queue.filter((q) => q.id !== item.id), revealed: false });
        return;
      }
      commit({
        queue: advanceQueue(latest.current.queue ?? queue, { ...item, due: srs.due, word: { ...(latest.current.queue?.[0]?.word ?? item.word), srs } }, now),
        revealed: false,
        reviewedCount: reviewedCount + 1,
        history: [...history, { logId, wordId: item.id }],
      });
      refreshBadge();
    });

  /** Hoàn tác lần chấm gần nhất và hiện lại thẻ đó ở mặt sau để chấm lại. */
  const undo = () =>
    exclusive(async () => {
      const { queue, history, reviewedCount } = latest.current;
      const last = history[history.length - 1];
      if (!queue || !last) return;
      // Dùng bản mới nhất trong DB: nghĩa hoặc bản dịch câu có thể đã đổi sau khi chấm.
      const word = await undoReview(db, last.logId);
      commit({
        history: history.slice(0, -1),
        ...(word ? { queue: [toQueued(word), ...queue.filter((q) => q.id !== word.id)], revealed: true, reviewedCount: reviewedCount - 1 } : {}),
      });
      refreshBadge();
    });

  const editMeaning = (wordId: number, meaning: string) =>
    exclusive(async () => {
      await updateWordMeaning(db, wordId, meaning);
      const word = await db.words.get(wordId);
      if (word) commit({ queue: latest.current.queue?.map((q) => (q.id === wordId ? { ...q, word } : q)) ?? null });
    });

  const removeWord = (wordId: number) =>
    exclusive(async () => {
      await deleteWord(db, wordId);
      commit({
        queue: latest.current.queue?.filter((q) => q.id !== wordId) ?? null,
        revealed: false,
        // Lịch sử của từ này đã bị xóa theo nên không hoàn tác được nữa.
        history: latest.current.history.filter((h) => h.wordId !== wordId),
      });
      refreshBadge();
    });

  /** Ghi bản dịch câu mới vào đúng ngữ cảnh của thẻ trong hàng đợi (DB đã được lưu trước đó). */
  function applySentenceTranslation(wordId: number, context: WordContext, text: string) {
    commit({
      queue:
        latest.current.queue?.map((item) => {
          if (item.id !== wordId) return item;
          const contexts = item.word.contexts.map((c) => (isSameContext(c, context) ? { ...c, sentenceTranslation: text } : c));
          return { ...item, word: { ...item.word, contexts } };
        }) ?? null,
    });
  }

  return { state, latest, error, upcoming, load, reveal, grade, undo, editMeaning, removeWord, applySentenceTranslation };
}
