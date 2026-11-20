import type { Settings } from '../storage/settings-store';
import { createGoogleFreeProvider } from './google-free-provider';
import { createOpenAiCompatibleProvider } from './openai-compatible-provider';
import type { TranslationProvider } from './translation-provider';

/** Tạo provider theo settings hiện tại; gọi mỗi lần dịch để đổi provider có hiệu lực ngay. */
export function createProviderFromSettings(settings: Settings): TranslationProvider {
  switch (settings.providerId) {
    case 'openai-compatible':
      return createOpenAiCompatibleProvider(settings.openAiCompatible);
    case 'google-free':
    default:
      return createGoogleFreeProvider();
  }
}
