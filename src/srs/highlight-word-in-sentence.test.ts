import { describe, expect, it } from 'vitest';
import { splitSentenceByWord } from './highlight-word-in-sentence';

describe('splitSentenceByWord', () => {
  it('marks every case-insensitive match and keeps the original casing', () => {
    expect(splitSentenceByWord('Bank by the bank.', 'bank')).toEqual([
      { text: 'Bank', highlight: true },
      { text: ' by the ', highlight: false },
      { text: 'bank', highlight: true },
      { text: '.', highlight: false },
    ]);
  });

  it('returns the whole sentence when the word is absent or empty', () => {
    expect(splitSentenceByWord('No match here.', 'xyz')).toEqual([{ text: 'No match here.', highlight: false }]);
    expect(splitSentenceByWord('Text', '  ')).toEqual([{ text: 'Text', highlight: false }]);
  });
});
