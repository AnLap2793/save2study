import { browser } from 'wxt/browser';

/** Yêu cầu cho cửa sổ tra từ. `text` rỗng: không đọc được vùng chọn, chỉ hiện hướng dẫn. */
export interface LookupRequest {
  text: string;
  url: string;
  title: string;
  /** Để tra lại cùng một từ vẫn được tính là yêu cầu mới. */
  requestedAt: number;
}

/** Nằm trong `storage.session` thay vì URL để nội dung bôi đen không vào lịch sử duyệt web. */
const LOOKUP_REQUEST_KEY = 'lookupRequest';

export async function putLookupRequest(request: Omit<LookupRequest, 'requestedAt'>, now = Date.now()): Promise<void> {
  await browser.storage.session.set({ [LOOKUP_REQUEST_KEY]: { ...request, requestedAt: now } satisfies LookupRequest });
}

export async function getLookupRequest(): Promise<LookupRequest | undefined> {
  return (await browser.storage.session.get(LOOKUP_REQUEST_KEY))[LOOKUP_REQUEST_KEY] as LookupRequest | undefined;
}

export function onLookupRequest(listener: (request: LookupRequest) => void): void {
  browser.storage.onChanged.addListener((changes, area) => {
    const next = area === 'session' ? changes[LOOKUP_REQUEST_KEY]?.newValue : undefined;
    if (next) listener(next as LookupRequest);
  });
}
