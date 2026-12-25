import Dexie, { type EntityTable } from 'dexie';
import type { TranslationResult, WordContext } from '../shared/translation-types';
import { createNewCard, type ReviewGrade, type StoredCard } from '../srs/review-scheduler';

export interface WordEntry {
  id: number;
  /** Dạng người dùng bôi đen (đã gộp khoảng trắng). */
  text: string;
  /** Khóa chống trùng, xem normalizeText. */
  normalized: string;
  sourceLang: string;
  targetLang: string;
  translation: TranslationResult | null;
  /** Người dùng đã tự sửa nghĩa chính; các lần lưu sau không được ghi đè nghĩa đó. */
  meaningEdited?: boolean;
  contexts: WordContext[];
  tags: string[];
  createdAt: number;
  updatedAt: number;
  /** Trạng thái lặp lại ngắt quãng (FSRS). */
  srs: StoredCard;
}

/** Một lần chấm thẻ. `before` là trạng thái thẻ ngay trước khi chấm: đủ để hoàn tác và để tính lại FSRS. */
export interface ReviewLog {
  id: number;
  wordId: number;
  reviewedAt: number;
  grade: ReviewGrade;
  before: StoredCard;
}

export interface TranslationCacheEntry {
  /** `${providerId}|${sourceLang}|${targetLang}|${normalized}` */
  key: string;
  result: TranslationResult;
  createdAt: number;
}

export type VocabularyDatabase = Dexie & {
  words: EntityTable<WordEntry, 'id'>;
  translationCache: EntityTable<TranslationCacheEntry, 'key'>;
  reviewLogs: EntityTable<ReviewLog, 'id'>;
};

/** Tạo kết nối DB; tham số name cho phép test dùng DB riêng. */
export function createVocabularyDatabase(name = 'save2study'): VocabularyDatabase {
  const db = new Dexie(name) as VocabularyDatabase;
  db.version(1).stores({
    words: '++id, &[normalized+sourceLang+targetLang], normalized, createdAt, updatedAt, *tags',
    translationCache: '&key, createdAt',
  });
  // v2: thêm lịch ôn FSRS. Chỉ bổ sung trường cho từ cũ (đến hạn từ lúc lưu), không xóa dữ liệu.
  db.version(2)
    .stores({
      words: '++id, &[normalized+sourceLang+targetLang], normalized, createdAt, updatedAt, *tags, srs.due',
    })
    .upgrade((tx) =>
      tx
        .table('words')
        .toCollection()
        .modify((word: Partial<WordEntry>) => {
          word.srs ??= createNewCard(word.createdAt ?? Date.now());
        }),
    );
  // v3: lịch sử ôn. Chỉ thêm bảng mới, không đụng tới dữ liệu từ.
  db.version(3).stores({ reviewLogs: '++id, wordId, reviewedAt' });
  return db;
}

let sharedDb: VocabularyDatabase | undefined;

/** DB dùng chung trong background và các trang extension. */
export function getVocabularyDatabase(): VocabularyDatabase {
  sharedDb ??= createVocabularyDatabase();
  return sharedDb;
}
