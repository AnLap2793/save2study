import { afterEach, beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { createNewCard } from '../srs/review-scheduler';
import { getBackupReminder, recordBackup, snoozeBackupReminder } from './backup-reminder';
import { saveReview } from './review-repository';
import { createVocabularyDatabase, type VocabularyDatabase } from './vocabulary-database';
import { saveWord } from './vocabulary-repository';

const DAY = 24 * 60 * 60 * 1000;
const START = 100 * DAY;
let db: VocabularyDatabase;
let n = 0;

beforeEach(() => {
  fakeBrowser.reset();
  db = createVocabularyDatabase(`backup-${n++}`);
});

afterEach(async () => {
  await db.delete();
});

const save = (text: string, now: number) =>
  saveWord(db, { text, sourceLang: 'en', targetLang: 'vi', translation: null, context: { sentence: '', url: 'https://a.com', title: '' } }, now);

it('never reminds when there is nothing to back up', async () => {
  expect(await getBackupReminder(db, START)).toBeNull();
});

it('without any backup, counts from the first saved word', async () => {
  await save('one', START);
  expect(await getBackupReminder(db, START + 13 * DAY)).toBeNull();
  expect(await getBackupReminder(db, START + 14 * DAY)).toBe('unknown');
});

it('after a backup, reminds only if words or reviews changed since', async () => {
  const { wordId } = await save('one', START);
  await recordBackup(START + DAY);
  expect(await getBackupReminder(db, START + 20 * DAY)).toBeNull();
  await saveReview(db, wordId, 'good', createNewCard(START), START + 2 * DAY);
  expect(await getBackupReminder(db, START + 20 * DAY)).toBe(19);
});

it('stays quiet for a week after being snoozed, and keeps the last backup time', async () => {
  await save('one', START);
  await recordBackup(START);
  await save('two', START + DAY);
  await snoozeBackupReminder(START + 20 * DAY);
  expect(await getBackupReminder(db, START + 26 * DAY)).toBeNull();
  expect(await getBackupReminder(db, START + 28 * DAY)).toBe(28);
});
