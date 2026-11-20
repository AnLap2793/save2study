import { describe, expect, it } from 'vitest';
import { buildUserPrompt, parseAiTranslationJson } from './ai-prompt-builder';
import { ProviderError } from './translation-provider';

describe('parseAiTranslationJson', () => {
  it('parses a valid JSON object and trims fields', () => {
    const raw = JSON.stringify({
      translation: ' sự tình cờ may mắn ',
      detectedSourceLang: 'EN',
      phonetic: '/ˌser.ənˈdɪp.ə.ti/',
      partOfSpeech: 'danh từ',
      definitions: ['a', '', 'b', 'c', 'd'],
      examples: ['It was serendipity.'],
      contextualMeaning: 'phát hiện tình cờ',
    });
    const result = parseAiTranslationJson(raw, 'openai-compatible');
    expect(result).toEqual({
      translation: 'sự tình cờ may mắn',
      detectedSourceLang: 'en',
      phonetic: '/ˌser.ənˈdɪp.ə.ti/',
      partOfSpeech: 'danh từ',
      definitions: ['a', 'b', 'c'],
      examples: ['It was serendipity.'],
      contextualMeaning: 'phát hiện tình cờ',
      providerId: 'openai-compatible',
    });
  });

  it('accepts JSON wrapped in a code fence with extra text', () => {
    const raw = 'Here you go:\n```json\n{"translation":"xin chào"}\n```';
    expect(parseAiTranslationJson(raw, 'p').translation).toBe('xin chào');
  });

  it('drops fields with the wrong type instead of failing', () => {
    const result = parseAiTranslationJson('{"translation":"a","definitions":"not-a-list","phonetic":42}', 'p');
    expect(result.definitions).toBeUndefined();
    expect(result.phonetic).toBeUndefined();
  });

  it.each([
    ['no JSON at all', 'sorry I cannot'],
    ['broken JSON', '{"translation": "a",}'],
    ['missing translation', '{"phonetic":"x"}'],
    ['empty translation', '{"translation":"  "}'],
  ])('throws ProviderError for %s', (_label, raw) => {
    expect(() => parseAiTranslationJson(raw, 'p')).toThrow(ProviderError);
  });
});

describe('buildUserPrompt', () => {
  it('encodes text and sentence as JSON so quotes in page text cannot break the prompt', () => {
    const prompt = buildUserPrompt({ text: 'say "hi"', contextSentence: 'He said "hi".', targetLang: 'vi' });
    expect(JSON.parse(prompt)).toEqual({ text: 'say "hi"', sentence: 'He said "hi".' });
  });
});
