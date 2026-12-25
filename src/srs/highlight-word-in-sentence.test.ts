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

  const highlighted = (sentence: string, word: string) =>
    splitSentenceByWord(sentence, word)
      .filter((p) => p.highlight)
      .map((p) => p.text);

  it('prefers whole words, and falls back to part of a word', () => {
    expect(highlighted('To concatenate, ask the cat.', 'cat')).toEqual(['cat']);
    expect(highlighted('He is running.', 'run')).toEqual(['run']);
  });

  it('treats accented letters as part of a word', () => {
    expect(highlighted('Một bàn, một bà.', 'bà')).toEqual(['bà']);
    expect(highlighted('The café is a caf.', 'caf')).toEqual(['caf']);
  });

  it('matches words in scripts written without spaces', () => {
    expect(highlighted('我喜欢学习中文。', '学习')).toEqual(['学习']);
  });

  it('matches words containing regex characters', () => {
    expect(highlighted('I like C++ (a lot).', 'C++')).toEqual(['C++']);
    expect(highlighted('A b.c and bxc.', 'b.c')).toEqual(['b.c']);
  });

  it('returns the whole sentence when the word is absent or empty', () => {
    expect(splitSentenceByWord('No match here.', 'xyz')).toEqual([{ text: 'No match here.', highlight: false }]);
    expect(splitSentenceByWord('Text', '  ')).toEqual([{ text: 'Text', highlight: false }]);
  });
});
