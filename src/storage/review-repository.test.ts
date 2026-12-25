import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gradeCard, type ReviewGrade } from '../srs/review-scheduler';
import { loadReviewPlan, saveReview, undoReview } from './review-repository';
import { createVocabularyDatabase, type VocabularyDatabase } from './vocabulary-database';
import { deleteWord, saveWord, undoSaveWord } from './vocabulary-repository';

const at = (day: number, hour: number) => new Date(2026, 0, day, hour).getTime();
const NOON = at(15, 12);

let db: VocabularyDatabase;
let n = 0;

beforeEach(() => {
  db = createVocabularyDatabase(`review-${n++}`);
});

afterEach(async () => {
  await db.delete();
});

const save = (text: string, savedAt: number) =>
  saveWord(db, { text, sourceLang: 'en', targetLang: 'vi', translation: null, context: { sentence: '', url: 'https://a.com', title: '' } }, savedAt);

async function review(wordId: number, grade: ReviewGrade, now: number) {
  const word = (await db.words.get(wordId))!;
  return (await saveReview(db, wordId, grade, gradeCard(word.srs, grade, now), now))!;
}

async function saveMany(count: number) {
  const ids: number[] = [];
  for (let i = 0; i < count; i++) ids.push((await save(`word${String.fromCharCode(97 + i)}`, at(14, 8) + i)).wordId);
  return ids;
}

describe('loadReviewPlan', () => {
  it('offers the oldest new words up to the daily limit and says when the rest become available', async () => {
    const ids = await saveMany(5);
    const plan = await loadReviewPlan(db, 2, NOON);
    expect(plan.words.map((w) => w.id)).toEqual(ids.slice(0, 2));
    expect(plan.waitingNew).toBe(3);
    expect(plan.nextDueAt).toBe(at(16, 0));
  });

  it('counts words started today against the limit and resets the next day', async () => {
    const ids = await saveMany(5);
    await review(ids[0]!, 'easy', NOON);
    await review(ids[1]!, 'easy', NOON);
    expect((await loadReviewPlan(db, 2, NOON + 1)).words).toEqual([]);
    expect((await loadReviewPlan(db, 2, at(16, 1))).words.map((w) => w.id)).toEqual(ids.slice(2, 4));
  });

  it('never limits words that are already being learned', async () => {
    const ids = await saveMany(3);
    for (const id of ids) await review(id, 'again', NOON);
    const plan = await loadReviewPlan(db, 1, NOON + 5 * 60_000);
    expect(plan.words).toHaveLength(3);
    expect(plan.waitingNew).toBe(0);
  });

  it('a limit of 0 pauses new words without promising a date', async () => {
    await saveMany(2);
    expect(await loadReviewPlan(db, 0, NOON)).toEqual({ words: [], waitingNew: 2, nextDueAt: undefined });
  });

  it('reports the next scheduled review when nothing is left', async () => {
    const [id] = await saveMany(1);
    await review(id!, 'easy', NOON);
    const due = (await db.words.get(id!))!.srs.due;
    expect(await loadReviewPlan(db, 10, NOON + 1)).toEqual({ words: [], waitingNew: 0, nextDueAt: due });
  });
});

describe('review history', () => {
  it('undo restores the card exactly, removes the log and gives the daily slot back', async () => {
    const ids = await saveMany(2);
    const before = (await db.words.get(ids[0]!))!;
    const logId = await review(ids[0]!, 'easy', NOON);
    expect(await db.reviewLogs.get(logId)).toEqual({ id: logId, wordId: ids[0], reviewedAt: NOON, grade: 'easy', before: before.srs });

    expect(await undoReview(db, logId)).toEqual(before);
    expect(await db.words.get(ids[0]!)).toEqual(before);
    expect(await db.reviewLogs.count()).toBe(0);
    expect((await loadReviewPlan(db, 1, NOON)).words.map((w) => w.id)).toEqual([ids[0]]);
  });

  it('undo keeps edits made after grading and ignores an unknown log', async () => {
    const [id] = await saveMany(1);
    const logId = await review(id!, 'good', NOON);
    await db.words.update(id!, { tags: ['edited'] });
    expect(await undoReview(db, logId)).toMatchObject({ tags: ['edited'], srs: { state: 0 } });
    expect(await undoReview(db, logId)).toBeUndefined();
  });

  it('does not log a review of a deleted word', async () => {
    const [id] = await saveMany(1);
    const { srs } = (await db.words.get(id!))!;
    await deleteWord(db, id!);
    expect(await saveReview(db, id!, 'good', srs, NOON)).toBeUndefined();
    expect(await db.reviewLogs.count()).toBe(0);
  });

  it('deleting a word or undoing its save removes only its own history', async () => {
    const [a, b] = await saveMany(2);
    const saved = await save('undone', NOON);
    for (const id of [a!, b!, saved.wordId]) await review(id, 'good', NOON);
    await deleteWord(db, a!);
    await undoSaveWord(db, saved);
    expect((await db.reviewLogs.toArray()).map((log) => log.wordId)).toEqual([b]);
  });
});
