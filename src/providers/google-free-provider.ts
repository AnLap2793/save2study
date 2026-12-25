import type { TranslateInput, TranslationResult } from '../shared/translation-types';
import { fetchProviderJson, ProviderError, type TranslationProvider } from './translation-provider';

const ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
export const GOOGLE_FREE_PROVIDER_ID = 'google-free';
const FORBIDDEN_HINT = 'Google có thể đang chặn tạm thời; thử lại sau hoặc đổi provider trong Cài đặt.';

/**
 * Endpoint Google Translate không chính thức (client=gtx). Không cần key nhưng
 * có thể bị chặn hoặc giới hạn bất kỳ lúc nào — UI gắn nhãn "thử nghiệm".
 */
export function createGoogleFreeProvider(): TranslationProvider {
  return {
    id: GOOGLE_FREE_PROVIDER_ID,
    usesContext: false,
    async translate(input: TranslateInput): Promise<TranslationResult> {
      // hl = ngôn ngữ giao diện, quyết định nhãn từ loại ("động từ" thay vì "verb").
      const params = new URLSearchParams({
        client: 'gtx',
        sl: input.sourceLang ?? 'auto',
        tl: input.targetLang,
        hl: input.targetLang,
        q: input.text,
      });
      // t = bản dịch, bd = từ điển theo từ loại, rm = phiên âm.
      for (const dt of ['t', 'bd', 'rm']) params.append('dt', dt);
      const data = await fetchProviderJson(`${ENDPOINT}?${params}`, { method: 'GET' }, 'Google Translate', FORBIDDEN_HINT);
      return parseGoogleFreeResponse(data);
    },
    async translateSentence({ text, targetLang }) {
      // Chỉ cần dt=t (bản dịch); không lấy từ điển/phiên âm cho câu dài.
      const params = new URLSearchParams({ client: 'gtx', sl: 'auto', tl: targetLang, dt: 't', q: text });
      const data = await fetchProviderJson(`${ENDPOINT}?${params}`, { method: 'GET' }, 'Google Translate', FORBIDDEN_HINT);
      return parseGoogleFreeResponse(data).translation;
    },
  };
}

/** Parse mảng lồng nhau mà endpoint trả về; tách riêng để test được. */
export function parseGoogleFreeResponse(data: unknown): TranslationResult {
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new ProviderError('invalid-response', 'Google Translate: phản hồi không đúng định dạng');
  }
  const segments = data[0] as unknown[][];

  const translation = segments
    .filter((row) => Array.isArray(row) && typeof row[0] === 'string')
    .map((row) => row[0] as string)
    .join('')
    .trim();
  if (!translation) {
    throw new ProviderError('invalid-response', 'Google Translate: không có bản dịch');
  }

  // Dòng phiên âm có dạng [null, null, phiên âm đích, phiên âm nguồn].
  const romanization = segments.find((row) => Array.isArray(row) && row[0] == null && typeof row[3] === 'string');
  const phonetic = romanization ? (romanization[3] as string) : undefined;

  const dictionary = Array.isArray(data[1]) ? (data[1] as unknown[][]) : [];
  const dictionaryEntries = dictionary
    .filter((entry) => Array.isArray(entry) && typeof entry[0] === 'string' && Array.isArray(entry[1]))
    .map((entry) => ({ pos: entry[0] as string, terms: (entry[1] as unknown[]).filter((t): t is string => typeof t === 'string') }));

  return {
    translation,
    detectedSourceLang: typeof data[2] === 'string' ? data[2] : undefined,
    phonetic,
    partOfSpeech: dictionaryEntries[0]?.pos,
    definitions: dictionaryEntries.map((e) => `${e.pos}: ${e.terms.slice(0, 5).join(', ')}`),
    providerId: GOOGLE_FREE_PROVIDER_ID,
  };
}
