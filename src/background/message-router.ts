import { browser } from 'wxt/browser';
import type { ErrorPayload, RequestMessage, ResponseMap } from '../messaging/message-types';
import { ProviderError } from '../providers/translation-provider';
import { loadSettings } from '../storage/settings-store';
import type { VocabularyDatabase } from '../storage/vocabulary-database';
import type { TranslationResult } from '../shared/translation-types';
import { announceVocabularyChange } from '../storage/vocabulary-change-signal';
import { getWordSummary, isWordSaved, listHighlightWords, saveWord, setContextSentenceTranslation, undoSaveWord } from '../storage/vocabulary-repository';
import { refreshDueBadge } from './badge-updater';
import { translateSentence, translateWithCache } from './translation-service';

const MAX_TEXT_LENGTH = 500;
const MAX_SENTENCE_LENGTH = 300;

/** Cập nhật badge và báo cho các trang đang tô từ. Lỗi ở đây không được làm hỏng thao tác lưu đã thành công. */
async function publishVocabularyChange(db: VocabularyDatabase): Promise<void> {
  try {
    await Promise.all([refreshDueBadge(db), announceVocabularyChange()]);
  } catch (err) {
    console.warn('save2study: không báo được thay đổi', err);
  }
}

function toErrorPayload(err: unknown): ErrorPayload {
  if (err instanceof ProviderError) return { error: { code: err.code, message: err.message } };
  return { error: { code: 'internal-error', message: err instanceof Error ? err.message : 'Lỗi không xác định' } };
}

/**
 * Xử lý một message từ content script hoặc trang extension.
 * Không bao giờ throw: lỗi được trả về dạng `{ error }` để bên gửi hiển thị.
 */
export async function handleMessage(
  db: VocabularyDatabase,
  message: RequestMessage,
): Promise<ResponseMap[RequestMessage['type']] | ErrorPayload> {
  try {
    switch (message.type) {
      case 'translate': {
        const settings = await loadSettings();
        const result = await translateWithCache(
          db,
          settings,
          message.text.slice(0, MAX_TEXT_LENGTH),
          message.contextSentence?.slice(0, MAX_SENTENCE_LENGTH),
          { skipCache: message.skipCache },
        );
        return { result };
      }
      case 'save-word': {
        const settings = await loadSettings();
        // Bản dịch câu thuộc về ngữ cảnh, không thuộc về từ: tách khỏi translation trước khi lưu.
        let translation: TranslationResult | null = null;
        let aiSentenceTranslation: string | undefined;
        if (message.translation) {
          ({ sentenceTranslation: aiSentenceTranslation, ...translation } = message.translation);
        }
        const sentenceTranslation = (message.context.sentenceTranslation ?? aiSentenceTranslation)?.slice(0, MAX_TEXT_LENGTH);
        const saved = await saveWord(db, {
          text: message.text.slice(0, MAX_TEXT_LENGTH),
          sourceLang: message.sourceLang || 'auto',
          targetLang: settings.targetLang,
          translation,
          context: {
            sentence: message.context.sentence.slice(0, MAX_SENTENCE_LENGTH),
            url: message.context.url,
            title: message.context.title,
            ...(sentenceTranslation ? { sentenceTranslation } : {}),
          },
        });
        await publishVocabularyChange(db);
        return saved;
      }
      case 'unsave-word':
        await undoSaveWord(db, message.saved);
        await publishVocabularyChange(db);
        return { ok: true };
      case 'translate-sentence': {
        const settings = await loadSettings();
        return { translation: await translateSentence(settings, message.text.slice(0, MAX_TEXT_LENGTH)) };
      }
      case 'save-sentence-translation':
        await setContextSentenceTranslation(db, message.wordId, message.context, message.sentenceTranslation.slice(0, MAX_TEXT_LENGTH));
        return { ok: true };
      case 'get-word-status':
        return { saved: await isWordSaved(db, message.text) };
      case 'get-highlight-words':
        return { words: await listHighlightWords(db, message.pageLang) };
      case 'get-word-summary':
        return { summary: await getWordSummary(db, message.text) };
      case 'open-options':
        // Content script không gọi được openOptionsPage nên nhờ background.
        await browser.runtime.openOptionsPage();
        return { ok: true };
      case 'refresh-badge':
        await announceVocabularyChange();
        return { due: await refreshDueBadge(db) };
      default:
        return { error: { code: 'unknown-message', message: 'Loại message không hỗ trợ' } };
    }
  } catch (err) {
    return toErrorPayload(err);
  }
}
