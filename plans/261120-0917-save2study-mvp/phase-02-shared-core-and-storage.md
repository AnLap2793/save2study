# Phase 02 — Lõi dùng chung & storage

## Files
- `src/shared/translation-types.ts` — `TranslateInput`, `TranslationResult`, `WordContext`.
- `src/shared/normalize-text.ts` — chuẩn hóa khóa chống trùng.
- `src/messaging/message-types.ts` — union message + response types.
- `src/storage/settings-store.ts` — settings mặc định, đọc/ghi `chrome.storage.local`.
- `src/storage/vocabulary-database.ts` — Dexie schema `words`, `translationCache`.
- `src/storage/vocabulary-repository.ts` — `saveWord` (gộp ngữ cảnh), `removeWord`, `findWord`, `listWords`, `updateWord`.
- `src/storage/translation-cache.ts` — get/put cache.

## Xác minh
Unit test: normalize, saveWord gộp ngữ cảnh (dùng `fake-indexeddb`), không thêm ngữ cảnh trùng URL+câu.
