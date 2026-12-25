import { normalizeText } from '../shared/normalize-text';
import type { TranslationResult, WordContext } from '../shared/translation-types';
import { createNewCard, REVIEW_GRADES, type ReviewGrade, type StoredCard } from '../srs/review-scheduler';
import type { VocabularyDatabase, WordEntry } from '../storage/vocabulary-database';
import { isSameContext, MAX_CONTEXTS_PER_WORD } from '../storage/vocabulary-repository';
import { EXPORT_FORMAT, type ExportedReview, type ExportedWord } from './vocabulary-export';

export interface ImportSummary {
  added: number;
  merged: number;
  skipped: number;
}

export class ImportFormatError extends Error {}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function parseContext(value: unknown): WordContext | null {
  if (!isRecord(value) || !isString(value.url) || !isNumber(value.savedAt)) return null;
  const context: WordContext = {
    sentence: isString(value.sentence) ? value.sentence : '',
    url: value.url,
    title: isString(value.title) ? value.title : '',
    savedAt: value.savedAt,
  };
  if (isString(value.sentenceTranslation) && value.sentenceTranslation) context.sentenceTranslation = value.sentenceTranslation;
  return context;
}

function parseTranslation(value: unknown): TranslationResult | null {
  if (!isRecord(value) || !isString(value.translation) || !isString(value.providerId)) return null;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter(isString) : undefined);
  const optional = (v: unknown) => (isString(v) ? v : undefined);
  const result: TranslationResult = {
    translation: value.translation,
    providerId: value.providerId,
    detectedSourceLang: optional(value.detectedSourceLang),
    phonetic: optional(value.phonetic),
    partOfSpeech: optional(value.partOfSpeech),
    definitions: strings(value.definitions),
    examples: strings(value.examples),
    contextualMeaning: optional(value.contextualMeaning),
  };
  // Bỏ trường undefined để bản ghi import giống hệt bản gốc.
  return Object.fromEntries(Object.entries(result).filter(([, v]) => v !== undefined)) as unknown as TranslationResult;
}

function parseCard(value: unknown): StoredCard | null {
  const fields = ['due', 'stability', 'difficulty', 'scheduled_days', 'learning_steps', 'reps', 'lapses', 'state'] as const;
  if (!isRecord(value) || !fields.every((f) => isNumber(value[f]))) return null;
  const card = Object.fromEntries(fields.map((f) => [f, value[f]])) as unknown as StoredCard;
  if (isNumber(value.last_review)) card.last_review = value.last_review;
  return card;
}

function parseReview(value: unknown): ExportedReview | null {
  if (!isRecord(value) || !isNumber(value.reviewedAt) || !REVIEW_GRADES.includes(value.grade as ReviewGrade)) return null;
  const before = parseCard(value.before);
  return before && { reviewedAt: value.reviewedAt, grade: value.grade as ReviewGrade, before };
}

/** Kiểm tra và chuẩn hóa một từ trong file; null nếu thiếu trường bắt buộc. */
function parseWord(value: unknown, now: number): ExportedWord | null {
  if (!isRecord(value) || !isString(value.text) || !isString(value.sourceLang) || !isString(value.targetLang)) return null;
  const normalized = normalizeText(value.text);
  if (!normalized) return null;
  const createdAt = isNumber(value.createdAt) ? value.createdAt : now;
  const reviews = (Array.isArray(value.reviews) ? value.reviews : []).map(parseReview).filter((r) => r !== null);
  return {
    text: value.text,
    normalized,
    sourceLang: value.sourceLang,
    targetLang: value.targetLang,
    translation: parseTranslation(value.translation),
    ...(value.meaningEdited === true ? { meaningEdited: true } : {}),
    contexts: (Array.isArray(value.contexts) ? value.contexts : []).map(parseContext).filter((c): c is WordContext => c !== null),
    tags: Array.isArray(value.tags) ? value.tags.filter(isString) : [],
    createdAt,
    updatedAt: isNumber(value.updatedAt) ? value.updatedAt : createdAt,
    srs: parseCard(value.srs) ?? createNewCard(createdAt),
    ...(reviews.length > 0 ? { reviews } : {}),
  };
}

/** Đọc file JSON export; ném ImportFormatError nếu không phải file của save2study. */
export function parseImportFile(text: string, now = Date.now()): { words: ExportedWord[]; skipped: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportFormatError('File không phải JSON hợp lệ');
  }
  if (!isRecord(data) || data.format !== EXPORT_FORMAT || !Array.isArray(data.words)) {
    throw new ImportFormatError('File không phải bản export của save2study');
  }
  const parsed = data.words.map((w) => parseWord(w, now));
  const words = parsed.filter((w): w is ExportedWord => w !== null);
  return { words, skipped: parsed.length - words.length };
}

/** Giữ lịch ôn của bản được ôn gần đây hơn. */
function newerCard(a: StoredCard, b: StoredCard): StoredCard {
  return (b.last_review ?? -1) > (a.last_review ?? -1) ? b : a;
}

function mergeWord(existing: WordEntry, incoming: ExportedWord): Partial<WordEntry> {
  const contexts = [...existing.contexts];
  for (const ctx of incoming.contexts) {
    const index = contexts.findIndex((c) => isSameContext(c, ctx));
    if (index === -1) contexts.push(ctx);
    // Giữ bản dịch câu đang có; chỉ lấy từ file khi ngữ cảnh chưa có.
    else if (!contexts[index]!.sentenceTranslation && ctx.sentenceTranslation) {
      contexts[index] = { ...contexts[index]!, sentenceTranslation: ctx.sentenceTranslation };
    }
  }
  contexts.sort((a, b) => a.savedAt - b.savedAt);
  return {
    contexts: contexts.slice(-MAX_CONTEXTS_PER_WORD),
    tags: [...new Set([...existing.tags, ...incoming.tags])],
    translation: existing.translation ?? incoming.translation,
    // Dấu "đã tự sửa" đi theo bản dịch được giữ lại.
    ...(!existing.translation && incoming.meaningEdited ? { meaningEdited: true } : {}),
    createdAt: Math.min(existing.createdAt, incoming.createdAt),
    updatedAt: Math.max(existing.updatedAt, incoming.updatedAt),
    srs: newerCard(existing.srs, incoming.srs),
  };
}

/** Thêm lịch sử ôn chưa có của một từ; cùng thời điểm chấm được coi là cùng một lần ôn. */
async function addMissingReviews(db: VocabularyDatabase, wordId: number, reviews: ExportedReview[]): Promise<void> {
  const known = new Set((await db.reviewLogs.where('wordId').equals(wordId).toArray()).map((log) => log.reviewedAt));
  await db.reviewLogs.bulkAdd(reviews.filter((r) => !known.has(r.reviewedAt)).map((r) => ({ ...r, wordId })));
}

/** Import vào DB: từ mới được thêm, từ đã có được gộp (không tạo bản ghi trùng). */
export async function importWords(db: VocabularyDatabase, words: ExportedWord[]): Promise<Omit<ImportSummary, 'skipped'>> {
  let added = 0;
  let merged = 0;
  await db.transaction('rw', db.words, db.reviewLogs, async () => {
    for (const { reviews, ...word } of words) {
      const existing = await db.words
        .where('[normalized+sourceLang+targetLang]')
        .equals([word.normalized, word.sourceLang, word.targetLang])
        .first();
      let wordId = existing?.id;
      if (existing) {
        await db.words.update(existing.id, mergeWord(existing, word));
        merged++;
      } else {
        wordId = await db.words.add(word);
        added++;
      }
      if (reviews && wordId !== undefined) await addMissingReviews(db, wordId, reviews);
    }
  });
  return { added, merged };
}
