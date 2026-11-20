import type { OpenAiCompatibleSettings } from '../storage/settings-store';
import type { TranslateInput, TranslationResult } from '../shared/translation-types';
import { buildSystemPrompt, buildUserPrompt, parseAiTranslationJson } from './ai-prompt-builder';
import { fetchProviderJson, ProviderError, type TranslationProvider } from './translation-provider';

export const OPENAI_COMPATIBLE_PROVIDER_ID = 'openai-compatible';

/** `https://x/v1/` → `https://x/v1/chat/completions` */
export function buildChatCompletionsUrl(baseUrl: string): string {
  return `${baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
}

/**
 * Provider cho mọi endpoint theo chuẩn OpenAI Chat Completions:
 * OpenAI, OpenRouter, DeepSeek, Groq, Ollama, LM Studio...
 */
export function createOpenAiCompatibleProvider(config: OpenAiCompatibleSettings): TranslationProvider {
  return {
    id: OPENAI_COMPATIBLE_PROVIDER_ID,
    usesContext: true,
    async translate(input: TranslateInput): Promise<TranslationResult> {
      if (!config.baseUrl.trim() || !config.model.trim()) {
        throw new ProviderError('missing-config', 'Chưa cấu hình base URL hoặc model cho provider AI');
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      // Endpoint local (Ollama, LM Studio) thường không cần key.
      if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;

      const body = {
        model: config.model.trim(),
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: buildSystemPrompt(input.targetLang) },
          { role: 'user', content: buildUserPrompt(input) },
        ],
      };

      const url = buildChatCompletionsUrl(config.baseUrl);
      const post = (payload: object) =>
        fetchProviderJson(url, { method: 'POST', headers, body: JSON.stringify(payload) }, 'AI provider');

      let data: unknown;
      try {
        data = await post(body);
      } catch (err) {
        // Một số server (vd. LM Studio) không nhận response_format=json_object; thử lại không có nó,
        // prompt vẫn yêu cầu JSON và parser chịu được chữ thừa.
        if (!(err instanceof ProviderError && err.code === 'http-error')) throw err;
        const { response_format: _ignored, ...withoutFormat } = body;
        data = await post(withoutFormat);
      }
      return parseAiTranslationJson(extractMessageContent(data), OPENAI_COMPATIBLE_PROVIDER_ID);
    },
  };
}

function extractMessageContent(data: unknown): string {
  const content = (data as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new ProviderError('invalid-response', 'AI provider: phản hồi thiếu choices[0].message.content');
  }
  return content;
}
