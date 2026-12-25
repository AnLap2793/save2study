import { splitSentenceByWord } from '../srs/highlight-word-in-sentence';
import type { ReviewLog, WordEntry } from '../storage/vocabulary-database';

export const EXPORT_FORMAT = 'save2study-vocabulary';
export const EXPORT_VERSION = 1;

export type ExportedReview = Omit<ReviewLog, 'id' | 'wordId'>;

/** Từ khi export: bỏ `id` vì id phụ thuộc DB nơi import; lịch sử ôn đi kèm từng từ vì cùng lý do. */
export type ExportedWord = Omit<WordEntry, 'id'> & { reviews?: ExportedReview[] };

export interface VocabularyExportFile {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_VERSION;
  exportedAt: number;
  words: ExportedWord[];
}

/** File JSON đầy đủ (gồm cả lịch ôn và lịch sử ôn) — dùng để sao lưu và import lại. */
export function buildJsonExport(words: WordEntry[], now = Date.now(), logs: ReviewLog[] = []): string {
  const reviewsByWord = new Map<number, ExportedReview[]>();
  for (const { id: _id, wordId, ...review } of logs) {
    const reviews = reviewsByWord.get(wordId);
    if (reviews) reviews.push(review);
    else reviewsByWord.set(wordId, [review]);
  }
  const file: VocabularyExportFile = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now,
    words: words.map(({ id, ...rest }) => {
      const reviews = reviewsByWord.get(id);
      return reviews ? { ...rest, reviews } : rest;
    }),
  };
  return JSON.stringify(file, null, 2);
}

function latestContext(word: WordEntry) {
  return word.contexts[word.contexts.length - 1];
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const CSV_HEADER = [
  'word', 'phonetic', 'part_of_speech', 'meaning', 'definitions', 'examples',
  'context_sentence', 'context_translation', 'source_url', 'source_lang', 'target_lang', 'created_at', 'next_review',
];

/** CSV theo RFC 4180, có BOM để Excel đọc đúng UTF-8. */
export function buildCsvExport(words: WordEntry[]): string {
  const rows = words.map((w) => {
    const t = w.translation;
    const ctx = latestContext(w);
    return [
      w.text,
      t?.phonetic ?? '',
      t?.partOfSpeech ?? '',
      t?.translation ?? '',
      (t?.definitions ?? []).join('; '),
      (t?.examples ?? []).join('; '),
      ctx?.sentence ?? '',
      ctx?.sentenceTranslation ?? '',
      ctx?.url ?? '',
      w.sourceLang,
      w.targetLang,
      new Date(w.createdAt).toISOString(),
      new Date(w.srs.due).toISOString(),
    ].map(csvCell).join(',');
  });
  return `﻿${[CSV_HEADER.join(','), ...rows].join('\r\n')}\r\n`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Một trường Anki: escape HTML và bỏ tab/xuống dòng vì chúng là ký tự phân tách. */
function ankiField(html: string): string {
  return html.replace(/[\t\r\n]+/g, ' ');
}

function highlightedSentenceHtml(sentence: string, word: string): string {
  return splitSentenceByWord(sentence, word)
    .map((part) => (part.highlight ? `<b>${escapeHtml(part.text)}</b>` : escapeHtml(part.text)))
    .join('');
}

function ankiFront(w: WordEntry): string {
  const ctx = latestContext(w);
  const sentence = ctx?.sentence ? `<br><i>${highlightedSentenceHtml(ctx.sentence, w.text)}</i>` : '';
  return `<b>${escapeHtml(w.text)}</b>${sentence}`;
}

function ankiBack(w: WordEntry): string {
  const t = w.translation;
  const parts: string[] = [];
  const meta = [t?.phonetic ? `/${t.phonetic.replace(/^\/|\/$/g, '')}/` : '', t?.partOfSpeech ?? ''].filter(Boolean).join(' · ');
  if (meta) parts.push(`<i>${escapeHtml(meta)}</i>`);
  parts.push(`<b>${escapeHtml(t?.translation ?? '')}</b>`);
  if (t?.contextualMeaning) parts.push(`Trong câu: ${escapeHtml(t.contextualMeaning)}`);
  const sentenceTranslation = latestContext(w)?.sentenceTranslation;
  if (sentenceTranslation) parts.push(`<i>${escapeHtml(sentenceTranslation)}</i>`);
  if (t?.definitions?.length) parts.push(`<ul>${t.definitions.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`);
  if (t?.examples?.length) parts.push(`<ul>${t.examples.map((e) => `<li><i>${escapeHtml(e)}</i></li>`).join('')}</ul>`);
  const ctx = latestContext(w);
  if (ctx && /^https?:\/\//i.test(ctx.url)) {
    parts.push(`<a href="${escapeHtml(ctx.url)}">${escapeHtml(ctx.title || ctx.url)}</a>`);
  }
  return parts.join('<br>');
}

/**
 * File text cho Anki ≥ 2.1.54 (File → Import): tab-separated, có header
 * chỉ định note type Basic, deck "save2study" và cột tag.
 */
export function buildAnkiExport(words: WordEntry[]): string {
  const header = ['#separator:Tab', '#html:true', '#notetype:Basic', '#deck:save2study', '#tags column:3'];
  const rows = words.map((w) => {
    const tags = ['save2study', ...w.tags].map((tag) => tag.replace(/\s+/g, '_')).join(' ');
    return [ankiField(ankiFront(w)), ankiField(ankiBack(w)), tags].join('\t');
  });
  return `${[...header, ...rows].join('\n')}\n`;
}
