import type { TranslateInput, TranslationResult } from '../shared/translation-types';
import { ProviderError } from './translation-provider';

/** Prompt hệ thống yêu cầu model trả về đúng một object JSON. */
export function buildSystemPrompt(targetLang: string): string {
  return [
    'You are a bilingual dictionary for language learners.',
    `Explain the given word or phrase for a learner whose native language is "${targetLang}".`,
    'Reply with ONE JSON object and nothing else, using exactly these keys:',
    '{',
    `  "translation": string — the shortest natural meaning in ${targetLang},`,
    '  "detectedSourceLang": string — ISO 639-1 code of the word\'s language,',
    '  "phonetic": string — IPA pronunciation, empty if not applicable,',
    `  "partOfSpeech": string — part of speech written in ${targetLang},`,
    `  "definitions": string[] — up to 3 short definitions in ${targetLang},`,
    '  "examples": string[] — up to 2 short example sentences in the source language,',
    `  "contextualMeaning": string — meaning in the given sentence, in ${targetLang}; empty if no sentence,`,
    `  "sentenceTranslation": string — natural translation of the whole given sentence into ${targetLang}; empty if no sentence`,
    '}',
  ].join('\n');
}

/** Prompt dịch câu/đoạn: trả lời thuần văn bản, không JSON. */
export function buildSentenceSystemPrompt(targetLang: string): string {
  return `Translate the user's text into "${targetLang}". Reply with the translation only, no quotes, notes or explanations.`;
}

export function buildUserPrompt(input: TranslateInput): string {
  return JSON.stringify({ text: input.text, sentence: input.contextSentence ?? '' });
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

function stringList(value: unknown, max: number): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim());
  return items.length > 0 ? items.slice(0, max) : undefined;
}

/**
 * Lấy object JSON từ câu trả lời của model (chịu được code fence hoặc chữ thừa
 * quanh JSON) rồi validate từng trường. Thiếu `translation` là lỗi.
 */
export function parseAiTranslationJson(raw: string, providerId: string): TranslationResult {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new ProviderError('invalid-response', 'AI không trả về JSON');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw new ProviderError('invalid-response', 'AI trả về JSON lỗi cú pháp');
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new ProviderError('invalid-response', 'AI trả về JSON không phải object');
  }

  const obj = parsed as Record<string, unknown>;
  const translation = optionalString(obj.translation);
  if (!translation) {
    throw new ProviderError('invalid-response', 'AI không trả về trường "translation"');
  }

  return {
    translation,
    detectedSourceLang: optionalString(obj.detectedSourceLang)?.toLowerCase(),
    phonetic: optionalString(obj.phonetic),
    partOfSpeech: optionalString(obj.partOfSpeech),
    definitions: stringList(obj.definitions, 3),
    examples: stringList(obj.examples, 2),
    contextualMeaning: optionalString(obj.contextualMeaning),
    sentenceTranslation: optionalString(obj.sentenceTranslation),
    providerId,
  };
}
