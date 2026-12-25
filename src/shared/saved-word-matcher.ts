import { usesUnspacedScript, wholeWordPattern, WORD_CHAR_CLASS } from './whole-word-pattern';

export interface WordMatch {
  /** Từ trong danh sách (đã chuẩn hóa), không phải dạng viết trên trang. */
  word: string;
  index: number;
  length: number;
}

interface Candidate {
  word: string;
  /** Từ chỉ gồm một token: token đã trùng là khớp, không cần regex. */
  isSingleToken: boolean;
  /** Chỉ biên dịch khi gặp token đầu: tạo hàng nghìn regex Unicode ngay lúc mở trang sẽ làm trang khựng lại. */
  pattern?: RegExp;
}

/** Từ một chữ cái (vd. "C++" chuẩn hóa thành "c") khớp quá nhiều chỗ không liên quan. */
const MIN_WORD_LENGTH = 2;

/**
 * Tạo hàm tìm các từ đã lưu trong một đoạn text. Tra theo từ đầu tiên qua Map thay vì ghép mọi từ vào một regex,
 * nên thời gian gần như không phụ thuộc số từ đã lưu. Hai từ chồng nhau thì lấy từ dài hơn.
 */
export function createSavedWordMatcher(words: string[]): (text: string) => WordMatch[] {
  const byFirstToken = new Map<string, Candidate[]>();
  const unspaced: string[] = [];
  const firstToken = new RegExp(`^${WORD_CHAR_CLASS}+`, 'u');

  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    if (usesUnspacedScript(word)) {
      unspaced.push(word);
      continue;
    }
    const token = firstToken.exec(word)?.[0].toLowerCase();
    if (!token || word.length < MIN_WORD_LENGTH) continue;
    const candidates = byFirstToken.get(token) ?? [];
    candidates.push({ word, isSingleToken: token.length === word.length });
    byFirstToken.set(token, candidates);
  }

  const tokens = new RegExp(`${WORD_CHAR_CLASS}+`, 'gu');
  const unspacedPattern = unspaced.length > 0 ? new RegExp(unspaced.map(wholeWordPattern).join('|'), 'giu') : null;

  function matchToken(text: string, token: RegExpExecArray): WordMatch | null {
    for (const candidate of byFirstToken.get(token[0].toLowerCase()) ?? []) {
      if (candidate.isSingleToken) return { word: candidate.word, index: token.index, length: token[0].length };
      candidate.pattern ??= new RegExp(wholeWordPattern(candidate.word), 'iuy');
      candidate.pattern.lastIndex = token.index;
      const found = candidate.pattern.exec(text);
      if (found) return { word: candidate.word, index: token.index, length: found[0].length };
    }
    return null;
  }

  return (text) => {
    const matches: WordMatch[] = [];
    let cursor = 0;
    for (const token of text.matchAll(tokens)) {
      if (token.index < cursor) continue;
      const match = matchToken(text, token);
      if (!match) continue;
      matches.push(match);
      cursor = match.index + match.length;
    }
    if (unspacedPattern) {
      for (const found of text.matchAll(unspacedPattern)) {
        matches.push({ word: found[0].toLowerCase(), index: found.index, length: found[0].length });
      }
    }
    return matches;
  };
}
