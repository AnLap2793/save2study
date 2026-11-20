import { describe, expect, it } from 'vitest';
import { positionCard, positionIcon } from './popup-positioning';

const viewport = { width: 1000, height: 800 };

describe('positionIcon', () => {
  it('places the icon below-right of the selection', () => {
    expect(positionIcon({ left: 100, right: 200, top: 100, bottom: 120 }, 26, viewport)).toEqual({ left: 206, top: 126 });
  });

  it('flips to the left and above near the bottom-right edge', () => {
    const pos = positionIcon({ left: 900, right: 990, top: 770, bottom: 790 }, 26, viewport);
    expect(pos).toEqual({ left: 868, top: 738 });
  });
});

describe('positionCard', () => {
  const card = { width: 320, height: 200 };

  it('opens below the selection when there is room', () => {
    expect(positionCard({ left: 100, right: 200, top: 100, bottom: 120 }, card, viewport)).toEqual({ left: 100, top: 126 });
  });

  it('opens above when there is no room below', () => {
    expect(positionCard({ left: 100, right: 200, top: 700, bottom: 720 }, card, viewport)).toEqual({ left: 100, top: 494 });
  });

  it('keeps the card inside the right edge', () => {
    expect(positionCard({ left: 900, right: 950, top: 100, bottom: 120 }, card, viewport).left).toBe(672);
  });
});
