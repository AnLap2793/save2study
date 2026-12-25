import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TranslationResult } from '../shared/translation-types';
import { createVocabularyDatabase, type VocabularyDatabase } from './vocabulary-database';
import { deleteWord, isWordSaved, listWords, saveWord, undoSaveWord, updateWordMeaning } from './vocabulary-repository';

const translation: TranslationResult = { translation: 'sự tình cờ', providerId: 'google-free' };

function input(url: string, sentence = 'Pure serendipity.', text = 'Serendipity') {
  return { text, sourceLang: 'en', targetLang: 'vi', translation, context: { sentence, url, title: 'Page' } };
}

let db: VocabularyDatabase;
let dbCounter = 0;

beforeEach(() => {
  db = createVocabularyDatabase(`test-${dbCounter++}`);
});

afterEach(async () => {
  await db.delete();
});

describe('saveWord', () => {
  it('creates a new entry with one context', async () => {
    const result = await saveWord(db, input('https://a.com'), 1000);
    expect(result).toEqual({ wordId: expect.any(Number), isNew: true, contextSavedAt: 1000 });
    const word = await db.words.get(result.wordId);
    expect(word?.normalized).toBe('serendipity');
    expect(word?.contexts).toHaveLength(1);
  });

  it('merges a second save from another page into the same entry', async () => {
    const first = await saveWord(db, input('https://a.com'), 1000);
    const second = await saveWord(db, input('https://b.com', 'Another serendipity.', '  serendipity, '), 2000);
    expect(second).toEqual({ wordId: first.wordId, isNew: false, contextSavedAt: 2000 });
    expect(await db.words.count()).toBe(1);
    const word = await db.words.get(first.wordId);
    expect(word?.contexts.map((c) => c.url)).toEqual(['https://a.com', 'https://b.com']);
    expect(word?.updatedAt).toBe(2000);
  });

  it('does not add the same context twice', async () => {
    await saveWord(db, input('https://a.com'), 1000);
    const again = await saveWord(db, input('https://a.com'), 2000);
    expect(again.contextSavedAt).toBeUndefined();
    const [word] = await db.words.toArray();
    expect(word!.contexts).toHaveLength(1);
  });

  it('keeps the old translation when the new save has none', async () => {
    const first = await saveWord(db, input('https://a.com'), 1000);
    await saveWord(db, { ...input('https://b.com'), translation: null }, 2000);
    expect((await db.words.get(first.wordId))?.translation).toEqual(translation);
  });

  it('completes a word saved without a translation once its language is known', async () => {
    const failed = await saveWord(db, { ...input('https://a.com'), sourceLang: 'auto', translation: null }, 1000);
    const retried = await saveWord(db, input('https://a.com'), 2000);
    expect(retried).toMatchObject({ wordId: failed.wordId, isNew: false });
    const words = await db.words.toArray();
    expect(words).toHaveLength(1);
    expect(words[0]).toMatchObject({ sourceLang: 'en', translation });
    expect(words[0]!.contexts).toHaveLength(1);
  });

  it('adds the context to the known word when a later translation fails', async () => {
    const first = await saveWord(db, input('https://a.com'), 1000);
    const failed = await saveWord(db, { ...input('https://b.com'), sourceLang: 'auto', translation: null }, 2000);
    expect(failed.wordId).toBe(first.wordId);
    const words = await db.words.toArray();
    expect(words).toHaveLength(1);
    expect(words[0]).toMatchObject({ sourceLang: 'en', translation });
    expect(words[0]!.contexts).toHaveLength(2);
  });

  it('keeps the same spelling in different known languages or target languages apart', async () => {
    await saveWord(db, input('https://a.com'), 1000);
    await saveWord(db, { ...input('https://b.com'), sourceLang: 'fr' }, 2000);
    await saveWord(db, { ...input('https://c.com'), sourceLang: 'auto', targetLang: 'ja', translation: null }, 3000);
    expect(await db.words.count()).toBe(3);
  });

  it('keeps a hand-edited meaning but refreshes the other fields on later saves', async () => {
    const { wordId } = await saveWord(db, input('https://a.com'), 1000);
    await updateWordMeaning(db, wordId, 'nghĩa của tôi');
    for (const [url, contextualMeaning] of [['https://b.com', 'nghĩa ở b'], ['https://c.com', 'nghĩa ở c']] as const) {
      await saveWord(db, { ...input(url), translation: { ...translation, contextualMeaning } });
      expect((await db.words.get(wordId))?.translation).toMatchObject({ translation: 'nghĩa của tôi', contextualMeaning });
    }
  });

  it('keeps a meaning typed in for a word that had no translation', async () => {
    const { wordId } = await saveWord(db, { ...input('https://a.com'), translation: null }, 1000);
    // Dạng bản ghi của các phiên bản trước: chỉ nhận ra được qua providerId 'manual'.
    await db.words.update(wordId, { translation: { translation: 'tự nhập', providerId: 'manual' } });
    await saveWord(db, input('https://b.com'));
    await saveWord(db, input('https://c.com'));
    expect((await db.words.get(wordId))?.translation?.translation).toBe('tự nhập');
  });

  it('rejects text that is empty after normalization', async () => {
    await expect(saveWord(db, input('https://a.com', 's', '...'))).rejects.toThrow();
  });
});

describe('undoSaveWord', () => {
  it('deletes a word created by that save', async () => {
    const result = await saveWord(db, input('https://a.com'));
    await undoSaveWord(db, result);
    expect(await db.words.count()).toBe(0);
  });

  it('only removes the context added by a merging save', async () => {
    await saveWord(db, input('https://a.com'), 1000);
    const merged = await saveWord(db, input('https://b.com', 'Other.'), 2000);
    await undoSaveWord(db, merged);
    const [word] = await db.words.toArray();
    expect(word!.contexts.map((c) => c.url)).toEqual(['https://a.com']);
  });
});

describe('queries and edits', () => {
  it('isWordSaved matches by normalized text', async () => {
    await saveWord(db, input('https://a.com'));
    expect(await isWordSaved(db, 'SERENDIPITY!')).toBe(true);
    expect(await isWordSaved(db, 'other')).toBe(false);
  });

  it('listWords returns newest first and filters by word or meaning', async () => {
    await saveWord(db, input('https://a.com'), 1000);
    await saveWord(db, { ...input('https://a.com', 'x', 'apple'), translation: { translation: 'quả táo', providerId: 'p' } }, 2000);
    expect((await listWords(db)).map((w) => w.text)).toEqual(['apple', 'Serendipity']);
    expect((await listWords(db, 'táo')).map((w) => w.text)).toEqual(['apple']);
    expect((await listWords(db, 'seren')).map((w) => w.text)).toEqual(['Serendipity']);
  });

  it('updateWordMeaning edits the meaning and works when there was no translation', async () => {
    const { wordId } = await saveWord(db, { ...input('https://a.com'), translation: null });
    await updateWordMeaning(db, wordId, 'tình cờ');
    expect((await db.words.get(wordId))?.translation).toEqual({ translation: 'tình cờ', providerId: 'manual' });
  });

  it('deleteWord removes the entry', async () => {
    const { wordId } = await saveWord(db, input('https://a.com'));
    await deleteWord(db, wordId);
    expect(await db.words.count()).toBe(0);
  });
});
