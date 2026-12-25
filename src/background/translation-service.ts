import { createProviderFromSettings } from '../providers/provider-registry';
import type { Settings } from '../storage/settings-store';
import { buildCacheKey, getCachedTranslation, putCachedTranslation } from '../storage/translation-cache';
import type { VocabularyDatabase } from '../storage/vocabulary-database';
import type { TranslationResult } from '../shared/translation-types';

/**
 * Dịch qua provider đang chọn, có cache. Kết quả phụ thuộc câu ngữ cảnh
 * (provider AI + có câu) không được cache, vì cùng từ có thể mang nghĩa khác ở câu khác.
 */
export async function translateWithCache(
  db: VocabularyDatabase,
  settings: Settings,
  text: string,
  contextSentence?: string,
  { skipCache = false }: { skipCache?: boolean } = {},
): Promise<TranslationResult> {
  const provider = createProviderFromSettings(settings);
  const cacheable = !provider.usesContext || !contextSentence;
  const cacheKey = buildCacheKey(provider.id, undefined, settings.targetLang, text);

  if (cacheable && !skipCache) {
    const cached = await getCachedTranslation(db, cacheKey);
    if (cached) return cached;
  }

  const result = await provider.translate({
    text,
    contextSentence: provider.usesContext ? contextSentence : undefined,
    targetLang: settings.targetLang,
  });

  if (cacheable) await putCachedTranslation(db, cacheKey, result);
  return result;
}

/** Dịch nguyên câu/đoạn bằng provider đang chọn. Không cache: bản dịch câu được lưu vào ngữ cảnh. */
export async function translateSentence(settings: Settings, text: string): Promise<string> {
  return createProviderFromSettings(settings).translateSentence({ text, targetLang: settings.targetLang });
}
