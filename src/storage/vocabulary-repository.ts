import { collapseWhitespace, normalizeText } from '../shared/normalize-text';
import type { TranslationResult, WordContext } from '../shared/translation-types';
import { createNewCard } from '../srs/review-scheduler';
import type { VocabularyDatabase, WordEntry } from './vocabulary-database';

export interface SaveWordInput {
  text: string;
  sourceLang: string;
  targetLang: string;
  translation: TranslationResult | null;
  context: Omit<WordContext, 'savedAt'>;
}

export interface SaveWordResult {
  wordId: number;
  /** true nếu tạo bản ghi mới; false nếu gộp vào từ đã có. */
  isNew: boolean;
  /** savedAt của ngữ cảnh vừa thêm, undefined nếu ngữ cảnh đã tồn tại. */
  contextSavedAt?: number;
}

export const MAX_CONTEXTS_PER_WORD = 20;

export function isSameContext(a: Pick<WordContext, 'url' | 'sentence'>, b: Pick<WordContext, 'url' | 'sentence'>): boolean {
  return a.url === b.url && a.sentence === b.sentence;
}

/**
 * Tìm bản ghi để gộp. 'auto' nghĩa là chưa biết ngôn ngữ nguồn (vd. lần dịch đó bị lỗi),
 * nên được coi là cùng một từ với bản ghi đã biết ngôn ngữ, theo cả hai chiều.
 */
async function findWordToMerge(
  db: VocabularyDatabase,
  normalized: string,
  sourceLang: string,
  targetLang: string,
): Promise<WordEntry | undefined> {
  const byKey = (lang: string) => db.words.where('[normalized+sourceLang+targetLang]').equals([normalized, lang, targetLang]).first();
  const exact = await byKey(sourceLang);
  if (exact) return exact;
  if (sourceLang !== 'auto') return byKey('auto');
  return db.words.where('normalized').equals(normalized).filter((w) => w.targetLang === targetLang).first();
}

/** Bản cũ chưa có `meaningEdited`: nghĩa nhập tay cho từ chưa dịch nhận ra được qua providerId. */
function hasEditedMeaning(word: WordEntry): boolean {
  return word.meaningEdited === true || word.translation?.providerId === 'manual';
}

/** Lấy bản dịch mới, trừ nghĩa chính nếu người dùng đã tự sửa. */
function mergeTranslation(existing: WordEntry, incoming: TranslationResult | null): TranslationResult | null {
  if (!incoming) return existing.translation;
  if (!existing.translation || !hasEditedMeaning(existing)) return incoming;
  return { ...incoming, translation: existing.translation.translation };
}

/**
 * Lưu từ. Nếu đã có từ cùng (normalized, sourceLang, targetLang) thì gộp ngữ cảnh
 * thay vì tạo bản ghi trùng; ngữ cảnh trùng (cùng URL và câu) không được thêm lại.
 */
export async function saveWord(db: VocabularyDatabase, input: SaveWordInput, now = Date.now()): Promise<SaveWordResult> {
  const normalized = normalizeText(input.text);
  if (!normalized) throw new Error('Từ rỗng sau khi chuẩn hóa');
  const newContext: WordContext = { ...input.context, savedAt: now };

  return db.transaction('rw', db.words, async () => {
    const existing = await findWordToMerge(db, normalized, input.sourceLang, input.targetLang);

    if (!existing) {
      const wordId = await db.words.add({
        text: collapseWhitespace(input.text),
        normalized,
        sourceLang: input.sourceLang,
        targetLang: input.targetLang,
        translation: input.translation,
        contexts: [newContext],
        tags: [],
        createdAt: now,
        updatedAt: now,
        srs: createNewCard(now),
      });
      return { wordId, isNew: true, contextSavedAt: now };
    }

    const hasContext = existing.contexts.some((c) => isSameContext(c, input.context));
    const contexts = hasContext
      ? fillMissingSentenceTranslation(existing.contexts, input.context)
      : [...existing.contexts, newContext].slice(-MAX_CONTEXTS_PER_WORD);
    await db.words.update(existing.id, {
      contexts,
      sourceLang: input.sourceLang === 'auto' ? existing.sourceLang : input.sourceLang,
      translation: mergeTranslation(existing, input.translation),
      ...(hasEditedMeaning(existing) ? { meaningEdited: true } : {}),
      updatedAt: now,
    });
    return { wordId: existing.id, isNew: false, contextSavedAt: hasContext ? undefined : now };
  });
}

/** Ngữ cảnh đã có mà chưa có bản dịch câu thì lấy bản dịch từ lần lưu mới. */
function fillMissingSentenceTranslation(contexts: WordContext[], incoming: Omit<WordContext, 'savedAt'>): WordContext[] {
  if (!incoming.sentenceTranslation) return contexts;
  return contexts.map((c) =>
    isSameContext(c, incoming) && !c.sentenceTranslation ? { ...c, sentenceTranslation: incoming.sentenceTranslation } : c,
  );
}

/** Gắn (hoặc thay) bản dịch câu cho ngữ cảnh khớp url + câu của một từ. */
export async function setContextSentenceTranslation(
  db: VocabularyDatabase,
  wordId: number,
  context: Pick<WordContext, 'url' | 'sentence'>,
  sentenceTranslation: string,
): Promise<void> {
  await db.transaction('rw', db.words, async () => {
    const word = await db.words.get(wordId);
    if (!word) return;
    await db.words.update(wordId, {
      contexts: word.contexts.map((c) => (isSameContext(c, context) ? { ...c, sentenceTranslation } : c)),
    });
  });
}

/**
 * Hoàn tác một lần lưu: xóa hẳn từ nếu lần lưu đó tạo từ mới,
 * ngược lại chỉ gỡ ngữ cảnh vừa thêm.
 */
export async function undoSaveWord(db: VocabularyDatabase, result: SaveWordResult): Promise<void> {
  if (result.isNew) return deleteWord(db, result.wordId);
  if (result.contextSavedAt === undefined) return;
  await db.transaction('rw', db.words, async () => {
    const word = await db.words.get(result.wordId);
    if (!word) return;
    await db.words.update(word.id, {
      contexts: word.contexts.filter((c) => c.savedAt !== result.contextSavedAt),
    });
  });
}

export async function isWordSaved(db: VocabularyDatabase, text: string): Promise<boolean> {
  const normalized = normalizeText(text);
  if (!normalized) return false;
  return (await db.words.where('normalized').equals(normalized).count()) > 0;
}

const baseLanguage = (code: string) => code.toLowerCase().split(/[-_]/)[0];

/**
 * Các từ (đã chuẩn hóa, không trùng) nên tô trên một trang. Trang khai báo ngôn ngữ thì chỉ lấy từ cùng ngôn ngữ:
 * "can" đã lưu từ tiếng Anh không nên sáng lên giữa bài tiếng Việt.
 */
export async function listHighlightWords(db: VocabularyDatabase, pageLang: string): Promise<string[]> {
  const words = await db.words.orderBy('normalized').toArray();
  const page = baseLanguage(pageLang.trim());
  return [...new Set(words.filter((w) => !page || w.sourceLang === 'auto' || baseLanguage(w.sourceLang) === page).map((w) => w.normalized))];
}

/** Từ và nghĩa đã lưu; cùng một từ lưu ở nhiều ngôn ngữ thì lấy bản cập nhật gần nhất. */
export async function getWordSummary(db: VocabularyDatabase, text: string): Promise<{ text: string; meaning: string | null } | null> {
  const matches = await db.words.where('normalized').equals(normalizeText(text)).sortBy('updatedAt');
  const word = matches[matches.length - 1];
  return word ? { text: word.text, meaning: word.translation?.translation ?? null } : null;
}

/** Danh sách từ, mới cập nhật trước; lọc theo chuỗi con nếu có query. */
export async function listWords(db: VocabularyDatabase, query = ''): Promise<WordEntry[]> {
  const q = normalizeText(query);
  const words = await db.words.orderBy('updatedAt').reverse().toArray();
  if (!q) return words;
  return words.filter(
    (w) => w.normalized.includes(q) || (w.translation?.translation ?? '').toLocaleLowerCase().includes(q),
  );
}

/** Xóa từ cùng lịch sử ôn của nó. */
export async function deleteWord(db: VocabularyDatabase, wordId: number): Promise<void> {
  await db.transaction('rw', db.words, db.reviewLogs, async () => {
    await db.words.delete(wordId);
    await db.reviewLogs.where('wordId').equals(wordId).delete();
  });
}

/** Sửa nghĩa chính do người dùng nhập tay. */
export async function updateWordMeaning(db: VocabularyDatabase, wordId: number, meaning: string): Promise<void> {
  await db.transaction('rw', db.words, async () => {
    const word = await db.words.get(wordId);
    if (!word) return;
    const translation: TranslationResult = word.translation
      ? { ...word.translation, translation: meaning }
      : { translation: meaning, providerId: 'manual' };
    await db.words.update(wordId, { translation, meaningEdited: true, updatedAt: Date.now() });
  });
}
