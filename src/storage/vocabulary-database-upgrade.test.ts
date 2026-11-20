import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { createVocabularyDatabase } from './vocabulary-database';
import { countDueWords } from './vocabulary-repository';

describe('schema upgrade v1 → v2', () => {
  it('keeps existing words and gives each a new card due from when it was saved', async () => {
    const name = 'upgrade-test';
    const v1 = new Dexie(name);
    v1.version(1).stores({
      words: '++id, &[normalized+sourceLang+targetLang], normalized, createdAt, updatedAt, *tags',
      translationCache: '&key, createdAt',
    });
    await v1.table('words').add({
      text: 'old',
      normalized: 'old',
      sourceLang: 'en',
      targetLang: 'vi',
      translation: { translation: 'cũ', providerId: 'google-free' },
      contexts: [{ sentence: 'An old word.', url: 'https://a.com', title: 'A', savedAt: 1234 }],
      tags: [],
      createdAt: 1234,
      updatedAt: 1234,
    });
    v1.close();

    const db = createVocabularyDatabase(name);
    try {
      const [word] = await db.words.toArray();
      expect(word).toMatchObject({ text: 'old', translation: { translation: 'cũ' }, contexts: [{ savedAt: 1234 }] });
      expect(word!.srs).toMatchObject({ due: 1234, reps: 0, state: 0 });
      expect(await countDueWords(db, 2000)).toBe(1);
    } finally {
      await db.delete();
    }
  });
});
