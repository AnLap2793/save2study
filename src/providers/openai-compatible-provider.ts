import type { OpenAiCompatibleSettings } from '../storage/settings-store';
import type { TranslateInput, TranslationResult } from '../shared/translation-types';
import { buildSentenceSystemPrompt, buildSystemPrompt, buildUserPrompt, parseAiTranslationJson } from './ai-prompt-builder';
import { fetchProviderJson, ProviderError, type TranslationProvider } from './translation-provider';

export const OPENAI_COMPATIBLE_PROVIDER_ID = 'openai-compatible';
const FORBIDDEN_HINT = 'Kiểm tra quyền của API key; với Ollama, kiểm tra biến OLLAMA_ORIGINS.';

/** `https://x/v1/` → `https://x/v1/chat/completions` */
export function buildChatCompletionsUrl(baseUrl: string): string {
  return `${baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
}

interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

/**
 * Provider cho mọi endpoint theo chuẩn OpenAI Chat Completions:
 * OpenAI, OpenRouter, DeepSeek, Groq, Ollama, LM Studio...
 */
export function createOpenAiCompatibleProvider(config: OpenAiCompatibleSettings): TranslationProvider {
  /** Gọi chat completions và trả về nội dung trả lời. `json` bật JSON mode (có dự phòng). */
  async function chat(messages: ChatMessage[], json: boolean): Promise<string> {
    if (!config.baseUrl.trim() || !config.model.trim()) {
      throw new ProviderError('missing-config', 'Chưa cấu hình base URL hoặc model cho provider AI');
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    // Endpoint local (Ollama, LM Studio) thường không cần key.
    if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;

    const url = buildChatCompletionsUrl(config.baseUrl);
    const body = { model: config.model.trim(), temperature: 0.2, messages };
    const post = (payload: object) =>
      fetchProviderJson(url, { method: 'POST', headers, body: JSON.stringify(payload) }, 'AI provider', FORBIDDEN_HINT);

    if (!json) return extractMessageContent(await post(body));
    try {
      return extractMessageContent(await post({ ...body, response_format: { type: 'json_object' } }));
    } catch (err) {
      // Một số server (vd. LM Studio) không nhận response_format=json_object; thử lại không có nó,
      // prompt vẫn yêu cầu JSON và parser chịu được chữ thừa.
      if (!(err instanceof ProviderError && err.code === 'http-error')) throw err;
      return extractMessageContent(await post(body));
    }
  }

  return {
    id: OPENAI_COMPATIBLE_PROVIDER_ID,
    usesContext: true,
    async translate(input: TranslateInput): Promise<TranslationResult> {
      const content = await chat(
        [
          { role: 'system', content: buildSystemPrompt(input.targetLang) },
          { role: 'user', content: buildUserPrompt(input) },
        ],
        true,
      );
      return parseAiTranslationJson(content, OPENAI_COMPATIBLE_PROVIDER_ID);
    },
    async translateSentence({ text, targetLang }) {
      const content = await chat(
        [
          { role: 'system', content: buildSentenceSystemPrompt(targetLang) },
          { role: 'user', content: text },
        ],
        false,
      );
      const translation = content.trim();
      if (!translation) throw new ProviderError('invalid-response', 'AI provider: bản dịch câu rỗng');
      return translation;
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
