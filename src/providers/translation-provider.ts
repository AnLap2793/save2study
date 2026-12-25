import type { TranslateInput, TranslationResult } from '../shared/translation-types';

export interface TranslationProvider {
  id: string;
  /** true nếu kết quả phụ thuộc câu ngữ cảnh (khi đó không cache theo từ). */
  usesContext: boolean;
  translate(input: TranslateInput): Promise<TranslationResult>;
  /** Dịch nguyên một câu/đoạn, trả về văn bản thuần. */
  translateSentence(input: { text: string; targetLang: string }): Promise<string>;
}

export type ProviderErrorCode =
  | 'missing-config'
  | 'invalid-api-key'
  | 'forbidden'
  | 'rate-limited'
  | 'http-error'
  | 'network-error'
  | 'invalid-response';

/** Lỗi có mã để UI hiển thị thông báo dễ hiểu; message không bao giờ chứa API key. */
export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

const REQUEST_TIMEOUT_MS = 20_000;

/**
 * fetch có timeout và chuyển lỗi HTTP/mạng thành ProviderError.
 * `forbiddenHint` gợi ý cách xử lý HTTP 403, vì nguyên nhân khác nhau theo provider.
 */
export async function fetchProviderJson(url: string, init: RequestInit, providerName: string, forbiddenHint: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (err) {
    const reason = err instanceof Error && err.name === 'TimeoutError' ? 'quá thời gian chờ' : 'lỗi mạng';
    throw new ProviderError('network-error', `${providerName}: ${reason}`);
  }

  if (response.status === 401) {
    throw new ProviderError('invalid-api-key', `${providerName}: API key thiếu hoặc không hợp lệ (HTTP 401)`);
  }
  if (response.status === 403) {
    throw new ProviderError('forbidden', `${providerName}: máy chủ từ chối yêu cầu (HTTP 403). ${forbiddenHint}`);
  }
  if (response.status === 429) {
    throw new ProviderError('rate-limited', `${providerName}: bị giới hạn tần suất, thử lại sau`);
  }
  if (!response.ok) {
    throw new ProviderError('http-error', `${providerName}: HTTP ${response.status}`);
  }
  try {
    return await response.json();
  } catch {
    throw new ProviderError('invalid-response', `${providerName}: phản hồi không phải JSON`);
  }
}
