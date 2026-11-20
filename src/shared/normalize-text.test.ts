import { describe, expect, it } from 'vitest';
import { collapseWhitespace, normalizeText } from './normalize-text';

describe('normalizeText', () => {
  it('lowercases, trims and collapses whitespace', () => {
    expect(normalizeText('  Hello   World \n')).toBe('hello world');
  });

  it('strips punctuation at both ends but keeps inner punctuation', () => {
    expect(normalizeText('"state-of-the-art,"')).toBe('state-of-the-art');
    expect(normalizeText("(don't)")).toBe("don't");
  });

  it('keeps Vietnamese diacritics and composes them consistently', () => {
    expect(normalizeText('Tiếng Việt')).toBe('tiếng việt');
    expect(normalizeText('Việt')).toBe(normalizeText('Việt'));
  });

  it('returns empty string for punctuation-only input', () => {
    expect(normalizeText(' ... ')).toBe('');
  });
});

describe('collapseWhitespace', () => {
  it('keeps case while collapsing whitespace', () => {
    expect(collapseWhitespace(' New\n  York ')).toBe('New York');
  });
});
