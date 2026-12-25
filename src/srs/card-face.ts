import { State } from 'ts-fsrs';
import type { WordContext } from '../shared/translation-types';
import type { WordEntry } from '../storage/vocabulary-database';
import { splitSentenceByWholeWord, type SentencePart } from './highlight-word-in-sentence';

/** Số lần chấm tối thiểu trước khi thẻ chuyển sang kiểu điền từ. */
export const CLOZE_MIN_REPS = 3;
/** Phần câu còn lại phải có từng này chữ cái mới đủ gợi nhớ từ bị che. */
const MIN_CLUE_LETTERS = 10;

export interface CardFace {
  /** Câu ngữ cảnh dùng cho lần ôn này. */
  context?: WordContext;
  /** Câu đã tách, các đoạn `highlight` phải che đi; null là thẻ thường. */
  cloze: SentencePart[] | null;
}

function countLetters(parts: SentencePart[]): number {
  return parts.reduce((total, part) => total + (part.highlight ? 0 : (part.text.match(/\p{L}/gu)?.length ?? 0)), 0);
}

function splitForCloze(context: WordContext, word: string): SentencePart[] | null {
  const parts = splitSentenceByWholeWord(context.sentence, word);
  return parts && countLetters(parts) >= MIN_CLUE_LETTERS ? parts : null;
}

/** Nghĩa là gợi ý ở mặt trước, nên phải có và không được chứa chính từ đó (vd. tên riêng giữ nguyên khi dịch). */
function hasSafeHint(word: WordEntry): boolean {
  const meaning = word.translation?.translation;
  return Boolean(meaning) && splitSentenceByWholeWord(meaning!, word.text) === null;
}

/** Lần đầu dùng câu mới nhất, mỗi lần chấm lùi về một câu cũ hơn rồi quay vòng. */
function rotate<T>(items: T[], reps: number): T | undefined {
  return items[items.length - 1 - (reps % items.length)];
}

/**
 * Chọn kiểu thẻ và câu cho một lần ôn. Chỉ phụ thuộc vào dữ liệu của từ, không ngẫu nhiên,
 * nên tải lại trang hay hoàn tác lần chấm vẫn ra đúng thẻ cũ.
 */
export function chooseCardFace(word: WordEntry, clozeEnabled: boolean): CardFace {
  const { reps, state } = word.srs;
  const withSentence = word.contexts.filter((c) => c.sentence);

  if (clozeEnabled && state === State.Review && reps >= CLOZE_MIN_REPS && hasSafeHint(word)) {
    const candidates = withSentence.flatMap((context) => {
      const cloze = splitForCloze(context, word.text);
      return cloze ? [{ context, cloze }] : [];
    });
    const face = rotate(candidates, reps);
    if (face) return face;
  }
  return { context: rotate(withSentence, reps) ?? word.contexts[word.contexts.length - 1], cloze: null };
}
