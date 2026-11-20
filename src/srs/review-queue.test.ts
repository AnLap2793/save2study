import { describe, expect, it } from 'vitest';
import { advanceQueue, IN_SESSION_WINDOW_MS } from './review-queue';

const NOW = 1_000_000;
const queue = [
  { id: 1, due: 0 },
  { id: 2, due: 0 },
  { id: 3, due: 0 },
];

describe('advanceQueue', () => {
  it('drops a card scheduled beyond the session window', () => {
    expect(advanceQueue(queue, { id: 1, due: NOW + IN_SESSION_WINDOW_MS + 1 }, NOW).map((c) => c.id)).toEqual([2, 3]);
  });

  it('moves a card due again soon to the end of the queue', () => {
    const next = advanceQueue(queue, { id: 1, due: NOW + 60_000 }, NOW);
    expect(next.map((c) => c.id)).toEqual([2, 3, 1]);
    expect(next[2]!.due).toBe(NOW + 60_000);
  });

  it('empties the queue after the last card is learned', () => {
    expect(advanceQueue([{ id: 9, due: 0 }], { id: 9, due: NOW + 3 * 86_400_000 }, NOW)).toEqual([]);
  });
});
