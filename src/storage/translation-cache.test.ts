import { expect, it } from 'vitest';
import { getCachedTranslation, purgeExpiredTranslations, putCachedTranslation } from './translation-cache';
import { createVocabularyDatabase } from './vocabulary-database';

it('purges only expired translations', async () => {
  const db = createVocabularyDatabase('cache-purge');
  const day = 24 * 60 * 60 * 1000;
  const now = 100 * day;
  const result = { translation: 'x', providerId: 'p' };
  try {
    await putCachedTranslation(db, 'old', result, now - 31 * day);
    await putCachedTranslation(db, 'fresh', result, now - 29 * day);
    expect(await purgeExpiredTranslations(db, now)).toBe(1);
    expect(await db.translationCache.get('old')).toBeUndefined();
    expect(await getCachedTranslation(db, 'fresh', now)).toEqual(result);
  } finally {
    await db.delete();
  }
});
