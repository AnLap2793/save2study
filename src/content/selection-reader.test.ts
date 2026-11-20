import { describe, expect, it } from 'vitest';
import { isAcceptableSelectionText } from './selection-reader';

describe('isAcceptableSelectionText', () => {
  it('accepts words and short phrases in any script', () => {
    expect(isAcceptableSelectionText('serendipity', 60)).toBe(true);
    expect(isAcceptableSelectionText('take off', 60)).toBe(true);
    expect(isAcceptableSelectionText('勉強', 60)).toBe(true);
  });

  it('rejects empty, too long, or letter-less selections', () => {
    expect(isAcceptableSelectionText('', 60)).toBe(false);
    expect(isAcceptableSelectionText('a'.repeat(61), 60)).toBe(false);
    expect(isAcceptableSelectionText('12,345.00', 60)).toBe(false);
    expect(isAcceptableSelectionText('→ !!', 60)).toBe(false);
  });
});
