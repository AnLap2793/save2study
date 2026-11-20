import { useEffect, useRef, useState } from 'preact/hooks';
import { sendMessage } from '../../src/messaging/send-message';
import { advanceQueue } from '../../src/srs/review-queue';
import { gradeCard, REVIEW_GRADES, type ReviewGrade } from '../../src/srs/review-scheduler';
import { getVocabularyDatabase, type WordEntry } from '../../src/storage/vocabulary-database';
import { listDueWords, saveReview } from '../../src/storage/vocabulary-repository';
import { Flashcard } from './flashcard';
import { GradeButtons } from './grade-buttons';

interface QueuedWord {
  id: number;
  due: number;
  word: WordEntry;
}

const GRADE_KEYS: Record<string, ReviewGrade> = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };

/** Trang ôn tập: lấy các từ đến hạn, lật thẻ bằng Space, chấm bằng phím 1–4. */
export function ReviewApp() {
  const db = getVocabularyDatabase();
  const [queue, setQueue] = useState<QueuedWord[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const current = queue?.[0];
  // Phím có thể tới trước khi Preact render lại; đọc state mới nhất qua ref và khóa trong lúc đang lưu
  // để một lần bấm không chấm hai lần (hoặc chấm nhầm thẻ cũ).
  const latest = useRef({ queue, revealed });
  latest.current = { queue, revealed };
  const busy = useRef(false);

  useEffect(() => {
    listDueWords(db)
      .then((words) => setQueue(words.map((word) => ({ id: word.id, due: word.srs.due, word }))))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Không đọc được dữ liệu'));
  }, []);

  /** Ghi bản dịch câu mới vào ngữ cảnh gần nhất của thẻ trong hàng đợi (DB đã được lưu trước đó). */
  function applySentenceTranslation(wordId: number, text: string) {
    setQueue((q) =>
      q?.map((item) => {
        if (item.id !== wordId) return item;
        const contexts = item.word.contexts.map((c, i, all) => (i === all.length - 1 ? { ...c, sentenceTranslation: text } : c));
        return { ...item, word: { ...item.word, contexts } };
      }) ?? null,
    );
  }

  function reveal() {
    if (busy.current || !latest.current.queue?.length) return;
    latest.current = { ...latest.current, revealed: true };
    setRevealed(true);
  }

  async function grade(value: ReviewGrade) {
    const { queue: q, revealed: isRevealed } = latest.current;
    const item = q?.[0];
    if (busy.current || !q || !item || !isRevealed) return;
    busy.current = true;
    try {
      const now = Date.now();
      const srs = gradeCard(item.word.srs, value, now);
      await saveReview(db, item.id, srs);
      const next = advanceQueue(q, { id: item.id, due: srs.due, word: { ...item.word, srs } }, now);
      latest.current = { queue: next, revealed: false };
      setQueue(next);
      setRevealed(false);
      setReviewedCount((n) => n + 1);
      void sendMessage({ type: 'refresh-badge' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được kết quả ôn');
    } finally {
      busy.current = false;
    }
  }

  // Đăng ký một lần: reveal/grade chỉ đọc ref nên không bị state cũ.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (!latest.current.revealed) reveal();
        else void grade('good');
        return;
      }
      const mapped = GRADE_KEYS[event.key];
      if (mapped && latest.current.revealed) {
        event.preventDefault();
        void grade(mapped);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main class="review">
      <header class="review-header">
        <h1>Ôn tập</h1>
        {queue && <span class="muted">Đã ôn {reviewedCount} · còn {queue.length}</span>}
      </header>
      {error && <p class="notice notice-error">{error}</p>}
      {!queue && !error && <p class="muted">Đang tải…</p>}
      {queue && !current && (
        <section class="panel review-done">
          <h2>{reviewedCount > 0 ? 'Xong phiên ôn hôm nay!' : 'Không có từ nào đến hạn.'}</h2>
          <p class="muted">Từ mới bạn lưu sẽ xuất hiện ở đây ngay; từ đã ôn sẽ quay lại theo lịch.</p>
        </section>
      )}
      {current && (
        <section class="panel">
          <Flashcard
            key={`${current.id}:${reviewedCount}`}
            word={current.word}
            revealed={revealed}
            onSentenceTranslated={(text) => applySentenceTranslation(current.id, text)}
          />
          {revealed ? (
            <GradeButtons card={current.word.srs} onGrade={(g) => void grade(g)} />
          ) : (
            <button class="btn btn-primary btn-show" type="button" onClick={reveal}>
              Hiện đáp án <kbd>Space</kbd>
            </button>
          )}
        </section>
      )}
      <p class="muted">
        Phím tắt: <kbd>Space</kbd> lật thẻ, {REVIEW_GRADES.map((g, i) => <span key={g}><kbd>{i + 1}</kbd> </span>)}
        chấm Quên / Khó / Được / Dễ.
      </p>
    </main>
  );
}
