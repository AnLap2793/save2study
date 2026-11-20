import { describe, expect, it } from 'vitest';
import { pickVoice, speechLangForWord } from './pronunciation';

const voices = [
  { lang: 'en-GB', name: 'Microsoft Hazel' },
  { lang: 'en-US', name: 'Microsoft David', default: true },
  { lang: 'en-US', name: 'Google US English' },
  { lang: 'en-GB', name: 'Google UK English Female' },
  { lang: 'ja-JP', name: 'Google 日本語' },
  { lang: 'vi_VN', name: 'Microsoft An' },
];

describe('pickVoice', () => {
  it('prefers an exact locale match, then a Google voice', () => {
    expect(pickVoice(voices, 'en-US')?.name).toBe('Google US English');
    expect(pickVoice(voices, 'en-GB')?.name).toBe('Google UK English Female');
  });

  it('falls back to any voice of the same language for a bare language code', () => {
    expect(pickVoice(voices, 'en')?.name).toMatch(/^Google/);
    expect(pickVoice(voices, 'ja')?.name).toBe('Google 日本語');
  });

  it('handles underscore locales and returns undefined when nothing matches', () => {
    expect(pickVoice(voices, 'vi')?.name).toBe('Microsoft An');
    expect(pickVoice(voices, 'ko')).toBeUndefined();
    expect(pickVoice([], 'en')).toBeUndefined();
  });
});

describe('speechLangForWord', () => {
  it('uses the known source language, then the detected one, then English', () => {
    expect(speechLangForWord({ sourceLang: 'ja', translation: null })).toBe('ja');
    expect(speechLangForWord({ sourceLang: 'auto', translation: { detectedSourceLang: 'fr' } })).toBe('fr');
    expect(speechLangForWord({ sourceLang: 'auto', translation: null })).toBe('en');
  });
});
