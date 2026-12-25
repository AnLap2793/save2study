import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../storage/settings-store';
import { createVocabularyDatabase, type VocabularyDatabase } from '../storage/vocabulary-database';
import { translateWithCache } from './translation-service';

const googleSettings: Settings = { ...DEFAULT_SETTINGS, providerId: 'google-free' };
const aiSettings: Settings = {
  ...DEFAULT_SETTINGS,
  providerId: 'openai-compatible',
  openAiCompatible: { baseUrl: 'https://ai.example.com/v1/', apiKey: 'test-key', model: 'm' },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function aiReply(content: string) {
  return jsonResponse({ choices: [{ message: { content } }] });
}

let db: VocabularyDatabase;
let n = 0;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  db = createVocabularyDatabase(`svc-${n++}`);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe('translateWithCache', () => {
  it('caches Google results so the second lookup does not hit the network', async () => {
    fetchMock.mockResolvedValue(jsonResponse([[['xin chào', 'hello']], null, 'en']));
    const first = await translateWithCache(db, googleSettings, 'Hello', 'Hello there.');
    const second = await translateWithCache(db, googleSettings, 'hello', 'Another sentence.');
    expect(first.translation).toBe('xin chào');
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('translate.googleapis.com');
  });

  it('does not cache AI results that depend on the context sentence', async () => {
    fetchMock.mockImplementation(async () => aiReply('{"translation":"ngân hàng"}'));
    await translateWithCache(db, aiSettings, 'bank', 'I went to the bank.');
    await translateWithCache(db, aiSettings, 'bank', 'The river bank.');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('sends the key as a Bearer header to {baseUrl}/chat/completions', async () => {
    fetchMock.mockResolvedValue(aiReply('{"translation":"x"}'));
    await translateWithCache(db, aiSettings, 'bank', 'I went to the bank.');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://ai.example.com/v1/chat/completions');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
    const body = JSON.parse(String(init?.body));
    expect(JSON.parse(body.messages[1].content)).toEqual({ text: 'bank', sentence: 'I went to the bank.' });
  });

  it('retries without response_format when the server rejects it', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'bad' }, 400)).mockResolvedValueOnce(aiReply('{"translation":"x"}'));
    const result = await translateWithCache(db, aiSettings, 'bank');
    expect(result.translation).toBe('x');
    expect(JSON.parse(String(fetchMock.mock.calls[1]![1]?.body)).response_format).toBeUndefined();
  });

  it('skipCache asks the provider again instead of returning the cached result', async () => {
    fetchMock.mockImplementation(async () => jsonResponse([[['xin chào', 'hello']], null, 'en']));
    await translateWithCache(db, googleSettings, 'hello');
    fetchMock.mockImplementation(async () => jsonResponse({}, 503));
    await expect(translateWithCache(db, googleSettings, 'hello', undefined, { skipCache: true })).rejects.toMatchObject({ code: 'http-error' });
  });

  it('reports 403 as a refused request with a provider-specific hint, without retrying', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}, 403));
    const ai = await translateWithCache(db, aiSettings, 'bank').catch((e: unknown) => e);
    expect(ai).toMatchObject({ code: 'forbidden', message: expect.stringContaining('OLLAMA_ORIGINS') });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const google = await translateWithCache(db, googleSettings, 'bank').catch((e: unknown) => e);
    expect(google).toMatchObject({ code: 'forbidden' });
    expect((google as Error).message).not.toContain('API key');
  });

  it('maps 401 to an invalid-api-key error without leaking the key', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'unauthorized' }, 401));
    const error = await translateWithCache(db, aiSettings, 'bank').catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'invalid-api-key' });
    expect(String((error as Error).message)).not.toContain('test-key');
  });
});
