export interface SentencePart {
  text: string;
  highlight: boolean;
}

/**
 * Tách câu thành các đoạn, đánh dấu chỗ trùng với từ (không phân biệt hoa thường).
 * Dùng để tô đậm từ trong câu ngữ cảnh trên flashcard và file Anki.
 */
export function splitSentenceByWord(sentence: string, word: string): SentencePart[] {
  const needle = word.trim();
  if (!needle) return [{ text: sentence, highlight: false }];

  const parts: SentencePart[] = [];
  const lowerSentence = sentence.toLocaleLowerCase();
  const lowerNeedle = needle.toLocaleLowerCase();
  let cursor = 0;
  let index = lowerSentence.indexOf(lowerNeedle);
  while (index !== -1) {
    if (index > cursor) parts.push({ text: sentence.slice(cursor, index), highlight: false });
    parts.push({ text: sentence.slice(index, index + needle.length), highlight: true });
    cursor = index + needle.length;
    index = lowerSentence.indexOf(lowerNeedle, cursor);
  }
  if (cursor < sentence.length) parts.push({ text: sentence.slice(cursor), highlight: false });
  return parts;
}
