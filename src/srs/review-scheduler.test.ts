import { describe, expect, it } from 'vitest';
import { createNewCard, formatDueLabel, formatInterval, gradeCard, previewNextDue } from './review-scheduler';

const NOW = Date.UTC(2026, 10, 20, 9, 0, 0);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

describe('review scheduler', () => {
  it('creates a new card that is due immediately', () => {
    const card = createNewCard(NOW);
    expect(card).toMatchObject({ due: NOW, reps: 0, lapses: 0, state: 0 });
    expect(card.last_review).toBeUndefined();
  });

  it('schedules again < hard < good < easy for a new card', () => {
    const preview = previewNextDue(createNewCard(NOW), NOW);
    expect(preview.again).toBeLessThan(preview.hard);
    expect(preview.hard).toBeLessThan(preview.good);
    expect(preview.good).toBeLessThan(preview.easy);
    expect(preview.again - NOW).toBeLessThanOrEqual(10 * MINUTE);
  });

  it('grading stores plain numbers (serializable) and records the review', () => {
    const graded = gradeCard(createNewCard(NOW), 'good', NOW);
    expect(typeof graded.due).toBe('number');
    expect(graded.last_review).toBe(NOW);
    expect(graded.reps).toBe(1);
    expect(JSON.parse(JSON.stringify(graded))).toEqual(graded);
  });

  it('a card answered "good" repeatedly moves out to days, and "again" counts a lapse', () => {
    let card = createNewCard(NOW);
    let now = NOW;
    for (let i = 0; i < 4; i++) {
      card = gradeCard(card, 'good', now);
      now = card.due;
    }
    expect(card.due - now + (now - card.last_review!)).toBeGreaterThan(DAY);
    const lapsed = gradeCard(card, 'again', card.due);
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.due - card.due).toBeLessThan(DAY);
  });
});

describe('formatDueLabel', () => {
  it('says due once the time has come, otherwise how long is left', () => {
    expect(formatDueLabel(1000, 1000)).toBe('Đến hạn');
    expect(formatDueLabel(0, 1000)).toBe('Đến hạn');
    expect(formatDueLabel(3 * 24 * 60 * 60 * 1000, 0)).toBe('3 ngày nữa');
  });
});

describe('formatInterval', () => {
  it.each([
    [30 * 1000, '1 phút'],
    [10 * MINUTE, '10 phút'],
    [3 * 60 * MINUTE, '3 giờ'],
    [4 * DAY, '4 ngày'],
    [62 * DAY, '2 tháng'],
    [400 * DAY, '1.1 năm'],
    [365 * DAY + DAY, '1 năm'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatInterval(ms)).toBe(text);
  });
});
