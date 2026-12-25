import { useEffect } from 'preact/hooks';
import { resolveReviewKey, type ReviewKeyFocus } from '../../src/srs/review-keys';
import { formatDueLabel } from '../../src/srs/review-scheduler';
import type { WordEntry } from '../../src/storage/vocabulary-database';
import { Flashcard } from './flashcard';
import { GradeButtons } from './grade-buttons';
import { useReviewSession } from './use-review-session';

function focusOf(target: EventTarget | null): ReviewKeyFocus {
  if (!(target instanceof Element)) return 'none';
  if (target.closest('input, textarea, select')) return 'text';
  if (target.closest('.speaker')) return 'speaker';
  return target.closest('a, button:not(.btn-show)') ? 'control' : 'none';
}

function upcomingText(upcoming: { nextDueAt?: number; waitingNew: number } | null): string {
  if (!upcoming) return '';
  const next = upcoming.nextDueAt === undefined ? '' : `Từ kế tiếp: ${formatDueLabel(upcoming.nextDueAt, Date.now())}.`;
  const waiting = upcoming.waitingNew > 0 ? `Còn ${upcoming.waitingNew} từ mới đang chờ vì đã đủ giới hạn mỗi ngày (đổi trong Cài đặt).` : '';
  return [next, waiting].filter(Boolean).join(' ') || 'Bôi đen một từ trên trang web rồi bấm icon để lưu từ mới.';
}

/** Trang ôn tập: lật thẻ bằng Space, chấm bằng phím 1–4, hoàn tác bằng Z. */
export function ReviewApp() {
  const session = useReviewSession();
  const { queue, revealed, reviewedCount, history, clozeEnabled } = session.state;
  const current = queue?.[0];

  // Đăng ký một lần: các thao tác chỉ đọc ref nên không bị state cũ.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const undoChord = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'z';
      if (((event.ctrlKey || event.metaKey || event.altKey) && !undoChord) || event.repeat) return;
      const action = resolveReviewKey(event.key, session.latest.current.revealed, focusOf(event.target));
      if (!action) return;
      event.preventDefault();
      if (action === 'reveal') session.reveal();
      else if (action === 'undo') void session.undo();
      else void session.grade(action);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function confirmRemove(word: WordEntry) {
    if (confirm(`Xóa "${word.text}" cùng lịch ôn và ngữ cảnh? Không thể hoàn tác.`)) void session.removeWord(word.id);
  }

  return (
    <main class="review">
      <header class="review-header">
        <h1>Ôn tập</h1>
        <div class="row">
          {history.length > 0 && (
            <button
              class="btn btn-small"
              type="button"
              title="Hoàn tác lần chấm vừa rồi"
              onClick={(e) => {
                // Bỏ focus để Space sau đó chấm thẻ, không hoàn tác thêm lần nữa.
                e.currentTarget.blur();
                void session.undo();
              }}
            >
              Hoàn tác <kbd>Z</kbd>
            </button>
          )}
          {queue && <span class="muted">Đã ôn {reviewedCount} · còn {queue.length}</span>}
        </div>
      </header>
      <div class="review-progress" aria-hidden="true">
        <div style={{ width: `${queue && reviewedCount > 0 ? (reviewedCount / (reviewedCount + queue.length)) * 100 : 0}%` }} />
      </div>
      {session.error && <p class="notice notice-error" role="alert">{session.error}</p>}
      {!queue && !session.error && <p class="muted">Đang tải…</p>}
      {queue && !current && (
        <section class="panel review-done">
          <h2>{reviewedCount > 0 ? `Xong! Bạn đã ôn ${reviewedCount} lượt.` : 'Không có từ nào cần ôn'}</h2>
          <p class="muted">{upcomingText(session.upcoming)}</p>
          <button class="btn" type="button" onClick={() => void session.load()}>
            Kiểm tra lại
          </button>
        </section>
      )}
      {current && (
        <section class="panel">
          <Flashcard
            key={`${current.id}:${reviewedCount}`}
            word={current.word}
            revealed={revealed}
            clozeEnabled={clozeEnabled}
            onSentenceTranslated={(context, text) => session.applySentenceTranslation(current.id, context, text)}
            onEditMeaning={(meaning) => void session.editMeaning(current.id, meaning)}
            onDelete={() => confirmRemove(current.word)}
          />
          {revealed ? (
            <GradeButtons card={current.word.srs} onGrade={(g) => void session.grade(g)} />
          ) : (
            <button class="btn btn-primary btn-show" type="button" onClick={session.reveal}>
              Hiện đáp án <kbd>Space</kbd>
            </button>
          )}
        </section>
      )}
      {current && revealed && (
        <p class="muted review-hint">
          Phím <kbd>1</kbd>–<kbd>4</kbd> để chấm, <kbd>Space</kbd> chấm "Được"
        </p>
      )}
    </main>
  );
}
