import { literalPattern, wholeWordPattern } from '../shared/whole-word-pattern';

export interface SentencePart {
  text: string;
  highlight: boolean;
}

function splitByPattern(sentence: string, pattern: string): SentencePart[] | null {
  const parts: SentencePart[] = [];
  let cursor = 0;
  for (const match of sentence.matchAll(new RegExp(pattern, 'giu'))) {
    if (match.index > cursor) parts.push({ text: sentence.slice(cursor, match.index), highlight: false });
    parts.push({ text: match[0], highlight: true });
    cursor = match.index + match[0].length;
  }
  if (cursor === 0) return null;
  if (cursor < sentence.length) parts.push({ text: sentence.slice(cursor), highlight: false });
  return parts;
}

/** Tách câu quanh các chỗ từ xuất hiện nguyên vẹn; null nếu không có chỗ nào. */
export function splitSentenceByWholeWord(sentence: string, word: string): SentencePart[] | null {
  const needle = word.trim();
  return needle ? splitByPattern(sentence, wholeWordPattern(needle)) : null;
}

/**
 * Tách câu thành các đoạn, đánh dấu chỗ trùng với từ (không phân biệt hoa thường).
 * Ưu tiên khớp nguyên từ; người dùng bôi đen một phần của từ thì mới khớp theo chuỗi con.
 * Dùng để tô đậm từ trong câu ngữ cảnh trên flashcard và file Anki.
 */
export function splitSentenceByWord(sentence: string, word: string): SentencePart[] {
  const needle = word.trim();
  return (
    splitSentenceByWholeWord(sentence, needle) ??
    (needle ? splitByPattern(sentence, literalPattern(needle)) : null) ?? [{ text: sentence, highlight: false }]
  );
}
