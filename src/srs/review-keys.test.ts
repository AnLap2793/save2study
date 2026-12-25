import { describe, expect, it } from 'vitest';
import { resolveReviewKey } from './review-keys';

describe('resolveReviewKey', () => {
  it('reveals with Space/Enter, then grades good', () => {
    for (const key of [' ', 'Enter']) {
      expect(resolveReviewKey(key, false, 'none')).toBe('reveal');
      expect(resolveReviewKey(key, true, 'none')).toBe('good');
    }
  });

  it('lets a focused button or link handle Space/Enter itself', () => {
    for (const key of [' ', 'Enter']) expect(resolveReviewKey(key, true, 'control')).toBeNull();
  });

  it('on the speaker, Enter plays the word while Space still flips the card', () => {
    expect(resolveReviewKey('Enter', false, 'speaker')).toBeNull();
    expect(resolveReviewKey(' ', false, 'speaker')).toBe('reveal');
  });

  it('undoes with Z on either side of the card', () => {
    expect(resolveReviewKey('z', false, 'none')).toBe('undo');
    expect(resolveReviewKey('Z', true, 'control')).toBe('undo');
  });

  it('leaves every key alone while typing', () => {
    for (const key of ['1', '4', ' ', 'Enter', 'z']) expect(resolveReviewKey(key, true, 'text')).toBeNull();
  });

  it('grades with 1-4 only after the card is revealed, wherever the focus is', () => {
    expect(['1', '2', '3', '4'].map((k) => resolveReviewKey(k, true, 'control'))).toEqual(['again', 'hard', 'good', 'easy']);
    expect(resolveReviewKey('1', false, 'none')).toBeNull();
    expect(resolveReviewKey('5', true, 'none')).toBeNull();
  });
});
