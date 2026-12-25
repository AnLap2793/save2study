import { normalizeText } from '../shared/normalize-text';
import type { TranslationResult } from '../shared/translation-types';
import type { VocabularyDatabase } from './vocabulary-database';

/** Cache cũ hơn mức này coi như hết hạn. */
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function buildCacheKey(providerId: string, sourceLang: string | undefined, targetLang: string, text: string): string {
  return [providerId, sourceLang ?? 'auto', targetLang, normalizeText(text)].join('|');
}

export async function getCachedTranslation(db: VocabularyDatabase, key: string, now = Date.now()): Promise<TranslationResult | undefined> {
  const entry = await db.translationCache.get(key);
  if (!entry || now - entry.createdAt > CACHE_TTL_MS) return undefined;
  return entry.result;
}

/** Xóa bản dịch đã hết hạn để cache không phình mãi. */
export async function purgeExpiredTranslations(db: VocabularyDatabase, now = Date.now()): Promise<number> {
  return db.translationCache.where('createdAt').below(now - CACHE_TTL_MS).delete();
}

export async function putCachedTranslation(db: VocabularyDatabase, key: string, result: TranslationResult, now = Date.now()): Promise<void> {
  await db.translationCache.put({ key, result, createdAt: now });
}
