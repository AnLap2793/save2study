# Phase 04 — Content script UI

## Files
- `src/content/selection-reader.ts` — đọc vùng chọn hợp lệ (độ dài, bỏ qua input/textarea/editable), trả text + rect + range.
- `src/content/context-sentence-extractor.ts` — tách câu bằng `Intl.Segmenter`.
- `src/content/floating-icon.ts`, `src/content/translation-card.ts` — DOM thuần.
- `src/content/content-ui-styles.ts` — CSS trong shadow root, sáng/tối.
- `entrypoints/content/index.ts` — `createShadowRootUi`, nối sự kiện, gửi message.

## Hành vi
- `mouseup`/`keyup` → nếu domain bị loại trừ hoặc chọn không hợp lệ thì ẩn.
- Click icon → gửi `translate` rồi `save-word` → render thẻ; nút "Bỏ lưu" gửi `unsave-word`.
- Ẩn khi Esc, click ngoài, cuộn.

## Xác minh
Unit test tách câu ngữ cảnh. Kiểm thử tay trong trình duyệt.
