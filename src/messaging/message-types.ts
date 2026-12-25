import type { SaveWordResult } from '../storage/vocabulary-repository';
import type { TranslationResult } from '../shared/translation-types';

/** Message content script / trang extension gửi tới background. */
export type RequestMessage =
  /** `skipCache`: luôn gọi provider, dùng cho nút "Lưu và thử dịch" để kiểm tra kết nối thật. */
  | { type: 'translate'; text: string; contextSentence?: string; skipCache?: boolean }
  | {
      type: 'save-word';
      text: string;
      sourceLang: string;
      translation: TranslationResult | null;
      context: { sentence: string; url: string; title: string; sentenceTranslation?: string };
    }
  | { type: 'unsave-word'; saved: SaveWordResult }
  | { type: 'get-word-status'; text: string }
  /** Các từ cần tô trên trang; `pageLang` là thuộc tính `lang` của trang, có thể rỗng. */
  | { type: 'get-highlight-words'; pageLang: string }
  /** Nghĩa đã lưu của một từ, để hiện khi rê chuột. */
  | { type: 'get-word-summary'; text: string }
  /** Dịch nguyên một câu/đoạn (câu ngữ cảnh, hoặc vùng chọn dài ở chế độ chỉ dịch). */
  | { type: 'translate-sentence'; text: string }
  /** Gắn bản dịch câu vào ngữ cảnh (url + câu) của một từ đã lưu. */
  | { type: 'save-sentence-translation'; wordId: number; context: { url: string; sentence: string }; sentenceTranslation: string }
  | { type: 'open-options' }
  /** Trang extension gửi sau khi tự sửa DB (ôn, xóa, import) để badge khớp dữ liệu. */
  | { type: 'refresh-badge' };

/** Message background gửi tới content script của một tab. */
export type TabMessage = {
  type: 'activate-selection';
  /** true khi gửi tới mọi khung (phím tắt): chỉ khung đang focus được trả lời. */
  focusedFrameOnly: boolean;
};

export interface ActivateSelectionResponse {
  /** Trang đã hiện thẻ dịch cho vùng chọn. */
  handled: boolean;
  /** Khi chưa xử lý được: text đang bôi đen, rỗng nếu không có. */
  text?: string;
}

export interface ErrorPayload {
  error: { code: string; message: string };
}

/** Kiểu phản hồi tương ứng với từng loại message. */
export interface ResponseMap {
  translate: { result: TranslationResult };
  'save-word': SaveWordResult;
  'unsave-word': { ok: true };
  'get-word-status': { saved: boolean };
  'get-highlight-words': { words: string[] };
  'get-word-summary': { summary: { text: string; meaning: string | null } | null };
  'translate-sentence': { translation: string };
  'save-sentence-translation': { ok: true };
  'open-options': { ok: true };
  'refresh-badge': { due: number };
}

export type ResponseFor<T extends RequestMessage['type']> = ResponseMap[T] | ErrorPayload;

export function isErrorPayload(value: unknown): value is ErrorPayload {
  return typeof value === 'object' && value !== null && 'error' in value;
}
