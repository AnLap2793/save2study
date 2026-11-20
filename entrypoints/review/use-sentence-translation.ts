import { useEffect, useState } from 'preact/hooks';
import { isErrorPayload } from '../../src/messaging/message-types';
import { sendMessage } from '../../src/messaging/send-message';
import type { WordContext } from '../../src/shared/translation-types';
import { getVocabularyDatabase } from '../../src/storage/vocabulary-database';
import { setContextSentenceTranslation } from '../../src/storage/vocabulary-repository';

export type SentenceTranslationStatus = { status: 'idle' | 'loading' } | { status: 'error'; message: string };

/**
 * Khi thẻ đã lật mà câu ngữ cảnh chưa có bản dịch: tự dịch một lần, lưu vào DB
 * rồi báo cho trang qua `onTranslated`. Lỗi thì trả về trạng thái để hiện nút thử lại.
 */
export function useSentenceTranslation(
  wordId: number,
  context: WordContext | undefined,
  revealed: boolean,
  onTranslated: (text: string) => void,
): { state: SentenceTranslationStatus; retry: () => void } {
  const [state, setState] = useState<SentenceTranslationStatus>({ status: 'idle' });
  const needsTranslation = Boolean(revealed && context?.sentence && !context.sentenceTranslation);

  async function translate() {
    if (!context?.sentence) return;
    setState({ status: 'loading' });
    const res = await sendMessage({ type: 'translate-sentence', text: context.sentence });
    if (isErrorPayload(res)) {
      setState({ status: 'error', message: res.error.message });
      return;
    }
    await setContextSentenceTranslation(getVocabularyDatabase(), wordId, context, res.translation);
    setState({ status: 'idle' });
    onTranslated(res.translation);
  }

  useEffect(() => {
    if (needsTranslation && state.status === 'idle') void translate();
  }, [needsTranslation]);

  return { state, retry: () => void translate() };
}
