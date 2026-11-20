import type { SaveWordResult } from '../storage/vocabulary-repository';
import type { TranslationResult } from '../shared/translation-types';

/** Message content script / trang extension gửi tới background. */
export type RequestMessage =
  | { type: 'translate'; text: string; contextSentence?: string }
  | {
      type: 'save-word';
      text: string;
      sourceLang: string;
      translation: TranslationResult | null;
      context: { sentence: string; url: string; title: string };
    }
  | { type: 'unsave-word'; saved: SaveWordResult }
  | { type: 'get-word-status'; text: string }
  | { type: 'open-options' }
  /** Trang extension gửi sau khi tự sửa DB (ôn, xóa, import) để badge khớp dữ liệu. */
  | { type: 'refresh-badge' };

export interface ErrorPayload {
  error: { code: string; message: string };
}

/** Kiểu phản hồi tương ứng với từng loại message. */
export interface ResponseMap {
  translate: { result: TranslationResult };
  'save-word': SaveWordResult;
  'unsave-word': { ok: true };
  'get-word-status': { saved: boolean };
  'open-options': { ok: true };
  'refresh-badge': { due: number };
}

export type ResponseFor<T extends RequestMessage['type']> = ResponseMap[T] | ErrorPayload;

export function isErrorPayload(value: unknown): value is ErrorPayload {
  return typeof value === 'object' && value !== null && 'error' in value;
}
