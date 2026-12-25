import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { gradeCard } from '../srs/review-scheduler';
import { createVocabularyDatabase, type VocabularyDatabase } from '../storage/vocabulary-database';
import { DEFAULT_SETTINGS, saveSettings } from '../storage/settings-store';
import { saveWord } from '../storage/vocabulary-repository';
import { formatBadgeText, refreshDueBadge } from './badge-updater';

let db: VocabularyDatabase;
let n = 0;

beforeEach(() => {
  fakeBrowser.reset();
  db = createVocabularyDatabase(`badge-${n++}`);
});

afterEach(async () => {
  await db.delete();
});

const input = (text: string) => ({
  text,
  sourceLang: 'en',
  targetLang: 'vi',
  translation: null,
  context: { sentence: '', url: 'https://a.com', title: '' },
});

describe('formatBadgeText', () => {
  it('hides the badge at zero and caps long numbers', () => {
    expect(formatBadgeText(0)).toBe('');
    expect(formatBadgeText(7)).toBe('7');
    expect(formatBadgeText(1000)).toBe('999+');
  });
});

describe('refreshDueBadge', () => {
  it('counts only words that are due now', async () => {
    await saveWord(db, input('one'), 1000);
    const { wordId } = await saveWord(db, input('two'), 1000);
    const word = (await db.words.get(wordId))!;
    await db.words.update(wordId, { srs: gradeCard(word.srs, 'easy', 2000) });

    expect(await refreshDueBadge(db, 3000)).toBe(1);
    expect(await browser.action.getBadgeText({})).toBe('1');
  });

  it('respects the daily limit for new words', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, newWordsPerDay: 2 });
    for (const text of ['one', 'two', 'three']) await saveWord(db, input(text), 1000);
    expect(await refreshDueBadge(db, 3000)).toBe(2);
  });

  it('clears the badge when nothing is due', async () => {
    expect(await refreshDueBadge(db, 3000)).toBe(0);
    expect(await browser.action.getBadgeText({})).toBe('');
  });
});
