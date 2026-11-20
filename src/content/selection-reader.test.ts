import { describe, expect, it } from 'vitest';
import { classifySelectionText, MAX_TRANSLATE_ONLY_LENGTH } from './selection-reader';

describe('classifySelectionText', () => {
  it('saves words and short phrases in any script', () => {
    expect(classifySelectionText('serendipity', 60)).toBe('save');
    expect(classifySelectionText('take off', 60)).toBe('save');
    expect(classifySelectionText('勉強', 60)).toBe('save');
    expect(classifySelectionText('a'.repeat(60), 60)).toBe('save');
  });

  it('switches to translate-only for longer selections up to the hard limit', () => {
    expect(classifySelectionText('a'.repeat(61), 60)).toBe('translate-only');
    expect(classifySelectionText('a'.repeat(MAX_TRANSLATE_ONLY_LENGTH), 60)).toBe('translate-only');
  });

  it('ignores empty, letter-less or too long selections', () => {
    expect(classifySelectionText('', 60)).toBeNull();
    expect(classifySelectionText('12,345.00', 60)).toBeNull();
    expect(classifySelectionText('→ !!', 60)).toBeNull();
    expect(classifySelectionText('a'.repeat(MAX_TRANSLATE_ONLY_LENGTH + 1), 60)).toBeNull();
  });
});
