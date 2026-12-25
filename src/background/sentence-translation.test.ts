import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { pickSentenceAt } from '../content/context-sentence-extractor';
import { parseAiTranslationJson } from '../providers/ai-prompt-builder';
import { DEFAULT_SETTINGS, saveSettings, type Settings } from '../storage/settings-store';
import { createVocabularyDatabase, type VocabularyDatabase } from '../storage/vocabulary-database';
import { saveWord, setContextSentenceTranslation } from '../storage/vocabulary-repository';
import { handleMessage } from './message-router';
import { translateSentence } from './translation-service';

const aiSettings: Settings = {
  ...DEFAULT_SETTINGS,
  providerId: 'openai-compatible',
  openAiCompatible: { baseUrl: 'https://ai.example.com/v1', apiKey: 'test-key', model: 'm' },
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const fetchMock = vi.fn<typeof fetch>();
let db: VocabularyDatabase;
let n = 0;

beforeEach(() => {
  fakeBrowser.reset();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  db = createVocabularyDatabase(`sentence-${n++}`);
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe('AI word lookup', () => {
  it('parses the sentence translation returned in the same call', () => {
    const result = parseAiTranslationJson('{"translation":"ngân hàng","sentenceTranslation":" Tôi đã đến ngân hàng. "}', 'p');
    expect(result.sentenceTranslation).toBe('Tôi đã đến ngân hàng.');
  });
});

describe('translateSentence', () => {
  it('Google: requests only the translation (dt=t) and returns plain text', async () => {
    fetchMock.mockResolvedValue(jsonResponse([[['Tôi đã đến ngân hàng.', 'I went to the bank.']], null, 'en']));
    const text = await translateSentence(DEFAULT_SETTINGS, 'I went to the bank.');
    expect(text).toBe('Tôi đã đến ngân hàng.');
    const url = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(url.searchParams.getAll('dt')).toEqual(['t']);
    expect(url.searchParams.get('tl')).toBe('vi');
  });

  it('AI: sends a plain-text prompt without JSON mode and trims the reply', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ choices: [{ message: { content: '  Tôi đã đến ngân hàng.\n' } }] }));
    expect(await translateSentence(aiSettings, 'I went to the bank.')).toBe('Tôi đã đến ngân hàng.');
    const body = JSON.parse(String(fetchMock.mock.calls[0]![1]?.body));
    expect(body.response_format).toBeUndefined();
    expect(body.messages[1]).toEqual({ role: 'user', content: 'I went to the bank.' });
    expect(body.messages[0].content).toContain('"vi"');
  });

  it('AI: an empty reply is an error', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ choices: [{ message: { content: '   ' } }] }));
    await expect(translateSentence(aiSettings, 'x')).rejects.toMatchObject({ code: 'invalid-response' });
  });
});

describe('storing sentence translations per context', () => {
  const input = (url: string, sentenceTranslation?: string) => ({
    text: 'bank',
    sourceLang: 'en',
    targetLang: 'vi',
    translation: { translation: 'ngân hàng', providerId: 'p' },
    context: { sentence: 'I went to the bank.', url, title: '', ...(sentenceTranslation ? { sentenceTranslation } : {}) },
  });

  it('keeps the translation on the context and fills it in when the same context is saved again', async () => {
    const { wordId } = await saveWord(db, input('https://a.com'), 1000);
    expect((await db.words.get(wordId))!.contexts[0]!.sentenceTranslation).toBeUndefined();
    await saveWord(db, input('https://a.com', 'Tôi đã đến ngân hàng.'), 2000);
    const word = (await db.words.get(wordId))!;
    expect(word.contexts).toHaveLength(1);
    expect(word.contexts[0]!.sentenceTranslation).toBe('Tôi đã đến ngân hàng.');
  });

  it('setContextSentenceTranslation only touches the matching context', async () => {
    const { wordId } = await saveWord(db, input('https://a.com'), 1000);
    await saveWord(db, input('https://b.com'), 2000);
    await setContextSentenceTranslation(db, wordId, { url: 'https://b.com', sentence: 'I went to the bank.' }, 'Bản dịch');
    const word = (await db.words.get(wordId))!;
    expect(word.contexts.map((c) => c.sentenceTranslation)).toEqual([undefined, 'Bản dịch']);
  });
});

describe('message router', () => {
  it('save-word moves the AI sentence translation from the word onto the context', async () => {
    await saveSettings(aiSettings);
    const res = await handleMessage(db, {
      type: 'save-word',
      text: 'bank',
      sourceLang: 'en',
      translation: { translation: 'ngân hàng', providerId: 'openai-compatible', sentenceTranslation: 'Tôi đã đến ngân hàng.' },
      context: { sentence: 'I went to the bank.', url: 'https://a.com', title: 'A' },
    });
    expect(res).toMatchObject({ isNew: true });
    const [word] = await db.words.toArray();
    expect(word!.translation).toEqual({ translation: 'ngân hàng', providerId: 'openai-compatible' });
    expect(word!.contexts[0]!.sentenceTranslation).toBe('Tôi đã đến ngân hàng.');
  });

  it('save-sentence-translation attaches a translation to a saved context', async () => {
    const { wordId } = await saveWord(db, input2(), 1000);
    const res = await handleMessage(db, {
      type: 'save-sentence-translation',
      wordId,
      context: { url: 'https://a.com', sentence: 'Hello there.' },
      sentenceTranslation: 'Xin chào.',
    });
    expect(res).toEqual({ ok: true });
    expect((await db.words.get(wordId))!.contexts[0]!.sentenceTranslation).toBe('Xin chào.');
  });

  it('attaches a translation to a sentence that was shortened around the word', async () => {
    const longText = `${'word '.repeat(100)}target ${'tail '.repeat(100)}`;
    const sentence = pickSentenceAt(longText, longText.indexOf('target'), 'target'.length, 'en');
    const context = { sentence, url: 'https://a.com', title: '' };
    const saved = await handleMessage(db, { type: 'save-word', text: 'target', sourceLang: 'en', translation: null, context });
    const { wordId } = saved as { wordId: number };
    await handleMessage(db, { type: 'save-sentence-translation', wordId, context, sentenceTranslation: 'Bản dịch' });
    expect((await db.words.get(wordId))!.contexts[0]).toMatchObject({ sentence, sentenceTranslation: 'Bản dịch' });
  });

  it('translate-sentence returns { error } instead of throwing when the provider fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 503));
    const res = await handleMessage(db, { type: 'translate-sentence', text: 'Hello there.' });
    expect(res).toMatchObject({ error: { code: 'http-error' } });
  });
});

function input2() {
  return {
    text: 'hello',
    sourceLang: 'en',
    targetLang: 'vi',
    translation: null,
    context: { sentence: 'Hello there.', url: 'https://a.com', title: '' },
  };
}
