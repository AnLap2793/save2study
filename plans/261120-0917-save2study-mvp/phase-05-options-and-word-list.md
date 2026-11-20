# Phase 05 — Options & danh sách từ

## Files
- `entrypoints/options/` — form: provider (`google-free` | `openai-compatible`), base URL, API key, model, ngôn ngữ đích, độ dài tối đa, domain loại trừ. Khi lưu base URL tùy chỉnh → `browser.permissions.request({ origins })`.
- `entrypoints/popup/` — danh sách từ: tìm kiếm, xem ngữ cảnh + link, sửa nghĩa, xóa.
- `src/ui/` — style dùng chung cho các trang extension.

## Xác minh
`pnpm build` thành công; kiểm thử tay mở options/popup.
