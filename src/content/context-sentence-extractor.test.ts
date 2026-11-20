import { describe, expect, it } from 'vitest';
import { pickSentenceAt } from './context-sentence-extractor';

describe('pickSentenceAt', () => {
  const text = 'The sky was grey. Finding that book was pure serendipity. We went home.';

  it('returns the sentence that contains the offset', () => {
    const offset = text.indexOf('serendipity');
    expect(pickSentenceAt(text, offset, 'serendipity'.length, 'en')).toBe('Finding that book was pure serendipity.');
  });

  it('returns the first sentence for offset 0', () => {
    expect(pickSentenceAt(text, 0, 3, 'en')).toBe('The sky was grey.');
  });

  it('collapses whitespace inside the sentence', () => {
    const messy = 'First   line\n  continues here. Next.';
    expect(pickSentenceAt(messy, 2, 3, 'en')).toBe('First line continues here.');
  });

  it('truncates very long sentences around the selection and keeps the word', () => {
    const long = `${'word '.repeat(100)}target ${'word '.repeat(100)}end.`;
    const offset = long.indexOf('target');
    const result = pickSentenceAt(long, offset, 6, 'en');
    expect(result).toContain('target');
    expect(result.length).toBeLessThanOrEqual(302);
    expect(result.startsWith('…')).toBe(true);
  });
});
