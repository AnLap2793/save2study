import { describe, expect, it } from 'vitest';
import { parseGoogleFreeResponse } from './google-free-provider';
import { ProviderError } from './translation-provider';

describe('parseGoogleFreeResponse', () => {
  it('parses translation, romanization, dictionary and detected language', () => {
    // Rút gọn từ phản hồi thật của translate_a/single?dt=t&dt=bd&dt=rm.
    const sample = [
      [
        ['sự tình cờ', 'serendipity', null, null, 10],
        [null, null, 'sự tình cờ', 'ˌserənˈdipədē'],
      ],
      [
        ['danh từ', ['sự tình cờ', 'sự may mắn'], [['sự tình cờ', ['serendipity'], null, 0.1]], 'serendipity', 1],
      ],
      'en',
    ];
    expect(parseGoogleFreeResponse(sample)).toEqual({
      translation: 'sự tình cờ',
      detectedSourceLang: 'en',
      phonetic: 'ˌserənˈdipədē',
      partOfSpeech: 'danh từ',
      definitions: ['danh từ: sự tình cờ, sự may mắn'],
      providerId: 'google-free',
    });
  });

  it('joins multiple translated segments', () => {
    const sample = [[['Xin chào. ', 'Hello. '], ['Bạn khỏe không?', 'How are you?']], null, 'en'];
    const result = parseGoogleFreeResponse(sample);
    expect(result.translation).toBe('Xin chào. Bạn khỏe không?');
    expect(result.definitions).toEqual([]);
    expect(result.phonetic).toBeUndefined();
  });

  it.each([
    ['non-array', { error: 'x' }],
    ['empty segments', [[], null, 'en']],
  ])('throws ProviderError for %s', (_label, data) => {
    expect(() => parseGoogleFreeResponse(data)).toThrow(ProviderError);
  });
});
