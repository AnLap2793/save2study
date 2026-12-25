import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gradeCard } from '../srs/review-scheduler';
import { createVocabularyDatabase, type VocabularyDatabase, type WordEntry } from '../storage/vocabulary-database';
import { saveReview } from '../storage/review-repository';
import { saveWord, updateWordMeaning } from '../storage/vocabulary-repository';
import { buildAnkiExport, buildCsvExport, buildJsonExport } from './vocabulary-export';
import { ImportFormatError, importWords, parseImportFile } from './vocabulary-import';

let db: VocabularyDatabase;
let n = 0;

beforeEach(() => {
  db = createVocabularyDatabase(`transfer-${n++}`);
});

afterEach(async () => {
  await db.delete();
});

async function seed(target: VocabularyDatabase): Promise<WordEntry[]> {
  await saveWord(target, {
    text: 'bank',
    sourceLang: 'en',
    targetLang: 'vi',
    translation: { translation: 'ngân hàng', providerId: 'google-free', partOfSpeech: 'danh từ', definitions: ['danh từ: ngân hàng, bờ'] },
    context: { sentence: 'I went to the "bank", then home.', url: 'https://a.com/x', title: 'A <page>', sentenceTranslation: 'Tôi đến <ngân hàng>.' },
  }, 1000);
  await saveWord(target, {
    text: 'ephemeral',
    sourceLang: 'en',
    targetLang: 'vi',
    translation: null,
    context: { sentence: 'Tabs\tand\nnewlines.', url: 'https://b.com', title: '' },
  }, 2000);
  const bank = (await target.words.where('normalized').equals('bank').first())!;
  await target.words.update(bank.id, { srs: gradeCard(bank.srs, 'good', 5000), tags: ['finance'] });
  return target.words.orderBy('createdAt').toArray();
}

const stripIds = (words: WordEntry[]) => words.map(({ id: _id, ...rest }) => rest);

describe('JSON export/import', () => {
  it('round-trips into an empty database without losing data', async () => {
    const original = await seed(db);
    const file = buildJsonExport(original, 9999);

    const target = createVocabularyDatabase(`transfer-target-${n++}`);
    try {
      const { words, skipped } = parseImportFile(file);
      expect(skipped).toBe(0);
      expect(await importWords(target, words)).toEqual({ added: 2, merged: 0 });
      expect(stripIds(await target.words.orderBy('createdAt').toArray())).toEqual(stripIds(original));
    } finally {
      await target.delete();
    }
  });

  it('a hand-edited meaning stays protected after export and import', async () => {
    const [bank] = await seed(db);
    await updateWordMeaning(db, bank!.id, 'nghĩa của tôi');
    const { words } = parseImportFile(buildJsonExport(await db.words.toArray()));
    await db.words.clear();
    await importWords(db, words);
    await saveWord(db, {
      text: 'bank', sourceLang: 'en', targetLang: 'vi',
      translation: { translation: 'bờ sông', providerId: 'google-free' },
      context: { sentence: 'River bank.', url: 'https://c.com', title: '' },
    });
    const word = await db.words.where('normalized').equals('bank').first();
    expect(word?.translation?.translation).toBe('nghĩa của tôi');
  });

  it('carries the review history along without duplicating it or storing it inside the word', async () => {
    const [bank] = await seed(db);
    await saveReview(db, bank!.id, 'good', gradeCard(bank!.srs, 'good', 60_000), 60_000);
    await saveReview(db, bank!.id, 'easy', gradeCard(bank!.srs, 'easy', 70_000), 70_000);
    const strip = async (source: VocabularyDatabase) => (await source.reviewLogs.toArray()).map(({ id: _id, wordId: _wordId, ...log }) => log);
    const file = buildJsonExport(await db.words.toArray(), 9999, await db.reviewLogs.toArray());

    const target = createVocabularyDatabase(`transfer-reviews-${n++}`);
    try {
      // Lệch id để chắc chắn log được gắn theo id mới, không phải id trong DB gốc.
      await saveWord(target, { text: 'other', sourceLang: 'en', targetLang: 'vi', translation: null, context: { sentence: '', url: 'https://z.com', title: '' } });
      for (let i = 0; i < 2; i++) await importWords(target, parseImportFile(file).words);
      const word = (await target.words.where('normalized').equals('bank').first())!;
      expect(word).not.toHaveProperty('reviews');
      expect(await strip(target)).toEqual(await strip(db));
      expect((await target.reviewLogs.toArray()).every((log) => log.wordId === word.id)).toBe(true);
    } finally {
      await target.delete();
    }
  });

  it('drops malformed review history but keeps the word', () => {
    const word = { text: 'ok', sourceLang: 'en', targetLang: 'vi', reviews: [{ reviewedAt: 1, grade: 'great', before: {} }, null] };
    const { words, skipped } = parseImportFile(JSON.stringify({ format: 'save2study-vocabulary', version: 1, words: [word] }));
    expect(skipped).toBe(0);
    expect(words[0]).not.toHaveProperty('reviews');
  });

  it('importing the same file twice merges instead of duplicating', async () => {
    const original = await seed(db);
    const { words } = parseImportFile(buildJsonExport(original));
    expect(await importWords(db, words)).toEqual({ added: 0, merged: 2 });
    expect(await db.words.count()).toBe(2);
    expect(stripIds(await db.words.orderBy('createdAt').toArray())).toEqual(stripIds(original));
  });

  it('merges contexts and keeps the more recently reviewed schedule', async () => {
    const [bank] = await seed(db);
    const reviewedLater = gradeCard(bank!.srs, 'easy', 50_000);
    const incoming = {
      ...bank!,
      contexts: [{ sentence: 'River bank.', url: 'https://c.com', title: 'C', savedAt: 3000 }],
      tags: ['geo'],
      srs: reviewedLater,
    };
    await importWords(db, parseImportFile(buildJsonExport([incoming])).words);
    const merged = (await db.words.get(bank!.id))!;
    expect(merged.contexts.map((c) => c.url)).toEqual(['https://a.com/x', 'https://c.com']);
    expect(merged.tags).toEqual(['finance', 'geo']);
    expect(merged.srs).toEqual(reviewedLater);
    expect(merged.translation?.translation).toBe('ngân hàng');
  });

  it('rejects files that are not save2study exports and skips malformed words', () => {
    expect(() => parseImportFile('not json')).toThrow(ImportFormatError);
    expect(() => parseImportFile('{"words":[]}')).toThrow(ImportFormatError);
    const file = JSON.stringify({ format: 'save2study-vocabulary', version: 1, words: [{ text: 'ok', sourceLang: 'en', targetLang: 'vi' }, { text: 42 }, null] });
    const { words, skipped } = parseImportFile(file, 7000);
    expect(skipped).toBe(2);
    expect(words[0]).toMatchObject({ text: 'ok', normalized: 'ok', contexts: [], tags: [], createdAt: 7000, translation: null });
    expect(words[0]!.srs.due).toBe(7000);
  });
});

describe('CSV export', () => {
  it('has a BOM, a header and RFC 4180 quoting', async () => {
    const csv = buildCsvExport(await seed(db));
    expect(csv.startsWith('﻿word,phonetic,')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[1]).toContain('bank,,danh từ,ngân hàng,"danh từ: ngân hàng, bờ"');
    expect(lines[1]).toContain('"I went to the ""bank"", then home.",Tôi đến <ngân hàng>.,https://a.com/x');
    expect(lines[0]).toContain('context_sentence,context_translation,source_url');
    expect(csv).toContain('"Tabs\tand\nnewlines."');
  });
});

describe('Anki export', () => {
  it('writes Anki headers and one tab-separated note per word with escaped HTML', async () => {
    const text = buildAnkiExport(await seed(db));
    const lines = text.trimEnd().split('\n');
    expect(lines.slice(0, 5)).toEqual(['#separator:Tab', '#html:true', '#notetype:Basic', '#deck:save2study', '#tags column:3']);
    expect(lines).toHaveLength(7);

    const [front, back, tags] = lines[5]!.split('\t');
    expect(front).toBe('<b>bank</b><br><i>I went to the &quot;<b>bank</b>&quot;, then home.</i>');
    expect(back).toContain('<b>ngân hàng</b>');
    expect(back).toContain('<i>Tôi đến &lt;ngân hàng&gt;.</i>');
    expect(back).toContain('<a href="https://a.com/x">A &lt;page&gt;</a>');
    expect(tags).toBe('save2study finance');

    expect(lines[6]!.split('\t')).toHaveLength(3);
    expect(lines[6]).toContain('Tabs and newlines.');
  });
});
