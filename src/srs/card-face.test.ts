import { describe, expect, it } from 'vitest';
import type { WordContext } from '../shared/translation-types';
import type { WordEntry } from '../storage/vocabulary-database';
import { chooseCardFace } from './card-face';
import { createNewCard } from './review-scheduler';

const context = (sentence: string, savedAt = 0): WordContext => ({ sentence, url: `https://example.com/${savedAt}`, title: '', savedAt });

function word(patch: { text?: string; meaning?: string | null; contexts: WordContext[]; reps?: number; state?: number }): WordEntry {
  const text = patch.text ?? 'bank';
  return {
    id: 1,
    text,
    normalized: text,
    sourceLang: 'en',
    targetLang: 'vi',
    translation: patch.meaning === null ? null : { translation: patch.meaning ?? 'bờ sông', providerId: 'p' },
    contexts: patch.contexts,
    tags: [],
    createdAt: 0,
    updatedAt: 0,
    srs: { ...createNewCard(0), reps: patch.reps ?? 3, state: patch.state ?? 2 },
  };
}

const long = context('We sat on the bank of the river.', 1);

describe('chooseCardFace', () => {
  it('hides every occurrence of a familiar word', () => {
    const face = chooseCardFace(word({ contexts: [context('Bank to bank, the river is wide.')] }), true);
    expect(face.cloze?.filter((p) => p.highlight).map((p) => p.text)).toEqual(['Bank', 'bank']);
    expect(face.cloze?.filter((p) => !p.highlight).some((p) => /bank/i.test(p.text))).toBe(false);
  });

  it.each([
    ['the option is off', word({ contexts: [long] }), false],
    ['the word is still being learned', word({ contexts: [long], reps: 2 }), true],
    ['the word was forgotten and is being relearned', word({ contexts: [long], state: 3 }), true],
    ['there is no meaning to use as a hint', word({ contexts: [long], meaning: null }), true],
    ['the meaning gives the word away', word({ contexts: [long], meaning: 'Bank (sông)' }), true],
    ['only part of a longer word was saved', word({ text: 'ban', contexts: [long] }), true],
    ['the sentence is little more than the word', word({ contexts: [context('Bank info')] }), true],
    ['there is no sentence', word({ contexts: [context('')] }), true],
  ])('uses a normal card when %s', (_name, entry, enabled) => {
    expect(chooseCardFace(entry, enabled).cloze).toBeNull();
  });

  it('starts with the newest sentence and moves to an older one after each review', () => {
    const contexts = [context('one', 1), context('two', 2), context('', 3), context('three', 4)];
    const shown = [0, 1, 2, 3].map((reps) => chooseCardFace(word({ contexts, reps, state: 0 }), true).context?.sentence);
    expect(shown).toEqual(['three', 'two', 'one', 'three']);
  });

  it('picks a sentence that can be used as a cloze when another cannot', () => {
    const contexts = [long, context('Bank', 2)];
    for (const reps of [3, 4]) expect(chooseCardFace(word({ contexts, reps }), true).context).toBe(long);
  });

  it('still returns the source of a word saved without a sentence', () => {
    const only = context('', 5);
    expect(chooseCardFace(word({ contexts: [only] }), true).context).toBe(only);
  });
});
