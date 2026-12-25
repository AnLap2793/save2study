import { describe, expect, it } from 'vitest';
import { createSavedWordMatcher } from './saved-word-matcher';

const found = (words: string[], text: string) => createSavedWordMatcher(words)(text).map((m) => [m.word, text.slice(m.index, m.index + m.length)]);

describe('createSavedWordMatcher', () => {
  it('finds whole words in any case and reports the saved form', () => {
    expect(found(['bank'], 'Bank, bankrupt, embank; BANK.')).toEqual([
      ['bank', 'Bank'],
      ['bank', 'BANK'],
    ]);
  });

  it('prefers the longest phrase and allows line breaks inside it', () => {
    expect(found(['look', 'look up', 'look up to'], 'Look\n   up the word, then look.')).toEqual([
      ['look up', 'Look\n   up'],
      ['look', 'look'],
    ]);
  });

  it('does not mistake accented words for unaccented ones', () => {
    expect(found(['ban', 'bàn'], 'Cái bàn và bản đồ')).toEqual([['bàn', 'bàn']]);
  });

  it('finds words inside text written without spaces', () => {
    expect(found(['学习', 'cat'], '我喜欢学习中文 with a cat')).toEqual([
      ['cat', 'cat'],
      ['学习', '学习'],
    ]);
  });

  it('skips single letters and handles an empty list', () => {
    expect(found(['c'], 'Vitamin C')).toEqual([]);
    expect(found([], 'anything')).toEqual([]);
  });

  // Mỗi trang mở ra đều dựng lại bộ khớp; biên dịch regex cho từng từ sẽ vượt giới hạn thời gian mặc định của test.
  it('handles a large vocabulary on a long page', () => {
    const words = Array.from({ length: 5000 }, (_, i) => `word${i} part`);
    const text = 'nothing here matches word42 part of it '.repeat(5000);
    const match = createSavedWordMatcher(words);
    expect(match(text)).toHaveLength(5000);
  });
});
