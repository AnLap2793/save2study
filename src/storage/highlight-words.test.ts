import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { handleMessage } from '../background/message-router';
import { createVocabularyDatabase, type VocabularyDatabase } from './vocabulary-database';
import { getWordSummary, listHighlightWords, saveWord } from './vocabulary-repository';

let db: VocabularyDatabase;
let n = 0;

beforeEach(() => {
  fakeBrowser.reset();
  db = createVocabularyDatabase(`highlight-${n++}`);
});

afterEach(async () => {
  await db.delete();
});

const save = (text: string, sourceLang: string, meaning: string | null, now: number) =>
  saveWord(
    db,
    {
      text,
      sourceLang,
      targetLang: 'vi',
      translation: meaning === null ? null : { translation: meaning, providerId: 'p' },
      context: { sentence: '', url: 'https://a.com', title: '' },
    },
    now,
  );

describe('listHighlightWords', () => {
  it('keeps to the language of the page, ignoring the region', async () => {
    await save('Can', 'en', 'có thể', 1);
    await save('Hund', 'de', 'chó', 2);
    await save('mystery', 'auto', null, 3);
    expect(await listHighlightWords(db, 'en-US')).toEqual(['can', 'mystery']);
    expect(await listHighlightWords(db, 'vi')).toEqual(['mystery']);
  });

  it('returns every word once when the page does not state a language', async () => {
    await save('die', 'en', 'chết', 1);
    await save('die', 'de', 'mạo từ', 2);
    expect(await listHighlightWords(db, '')).toEqual(['die']);
  });
});

describe('getWordSummary', () => {
  it('returns the saved form and the most recent meaning', async () => {
    await save('Die', 'en', 'chết', 1);
    await save('die', 'de', 'mạo từ', 2);
    expect(await getWordSummary(db, 'DIE')).toEqual({ text: 'die', meaning: 'mạo từ' });
  });

  it('handles words without a meaning and unknown words', async () => {
    await save('blank', 'auto', null, 1);
    expect(await getWordSummary(db, 'blank')).toEqual({ text: 'blank', meaning: null });
    expect(await getWordSummary(db, 'missing')).toBeNull();
  });
});

describe('vocabulary change signal', () => {
  const changedAt = async () => (await browser.storage.local.get('vocabularyChangedAt')).vocabularyChangedAt;

  it('is sent after saving, but not after only looking a word up', async () => {
    await handleMessage(db, { type: 'get-word-summary', text: 'x' });
    expect(await changedAt()).toBeUndefined();
    await handleMessage(db, { type: 'save-word', text: 'x1', sourceLang: 'en', translation: null, context: { sentence: '', url: 'https://a.com', title: '' } });
    expect(await changedAt()).toBeTypeOf('number');
  });
});
