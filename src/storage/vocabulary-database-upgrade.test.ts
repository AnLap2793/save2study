import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { createVocabularyDatabase } from './vocabulary-database';
import { loadReviewPlan } from './review-repository';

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
      expect((await loadReviewPlan(db, 10, 2000)).words).toHaveLength(1);
    } finally {
      await db.delete();
    }
  });
});

describe('schema upgrade v2 → v3', () => {
  it('adds an empty review history and leaves words untouched', async () => {
    const name = 'upgrade-v3-test';
    const v2 = new Dexie(name);
    v2.version(2).stores({
      words: '++id, &[normalized+sourceLang+targetLang], normalized, createdAt, updatedAt, *tags, srs.due',
      translationCache: '&key, createdAt',
    });
    const word = {
      id: 7,
      text: 'old',
      normalized: 'old',
      sourceLang: 'en',
      targetLang: 'vi',
      translation: { translation: 'cũ', providerId: 'google-free' },
      contexts: [{ sentence: 'An old word.', url: 'https://a.com', title: 'A', savedAt: 1234 }],
      tags: ['t'],
      createdAt: 1234,
      updatedAt: 1234,
      srs: { due: 9000, stability: 3, difficulty: 5, scheduled_days: 2, learning_steps: 0, reps: 4, lapses: 1, state: 2, last_review: 5000 },
    };
    await v2.table('words').add(word);
    v2.close();

    const db = createVocabularyDatabase(name);
    try {
      expect(await db.words.toArray()).toEqual([word]);
      expect(await db.reviewLogs.count()).toBe(0);
    } finally {
      await db.delete();
    }
  });
});
