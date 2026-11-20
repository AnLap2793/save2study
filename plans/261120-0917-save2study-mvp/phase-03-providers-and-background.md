# Phase 03 — Providers & background

## Files
- `src/providers/translation-provider.ts` — interface + lỗi `ProviderError`.
- `src/providers/google-free-provider.ts` — gọi `translate.googleapis.com/translate_a/single` với `dt=t,bd,rm`; parse nghĩa, phiên âm, từ loại.
- `src/providers/openai-compatible-provider.ts` — `POST {baseUrl}/chat/completions`, `response_format: json_object`.
- `src/providers/ai-prompt-builder.ts` — prompt + `parseAiTranslationJson` (validate).
- `src/providers/provider-registry.ts` — chọn provider theo settings.
- `src/background/translation-service.ts` — cache → provider → cache.
- `src/background/message-router.ts` — xử lý `translate`, `save-word`, `unsave-word`, `get-word-status`, trả `{ error }` thay vì throw.
- `entrypoints/background.ts`.

## Xác minh
Unit test parse Google response mẫu và parse JSON AI (hợp lệ, có code fence, thiếu trường).
