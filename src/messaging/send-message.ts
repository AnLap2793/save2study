import { browser } from 'wxt/browser';
import type { RequestMessage, ResponseFor } from './message-types';

/** Gửi message tới background với kiểu phản hồi được suy ra từ `type`. */
export async function sendMessage<M extends RequestMessage>(message: M): Promise<ResponseFor<M['type']>> {
  try {
    return (await browser.runtime.sendMessage(message)) as ResponseFor<M['type']>;
  } catch (err) {
    // Thường xảy ra khi extension vừa được reload và content script cũ mất kết nối.
    return {
      error: {
        code: 'runtime-unavailable',
        message: err instanceof Error ? err.message : 'Không kết nối được tới extension',
      },
    };
  }
}
