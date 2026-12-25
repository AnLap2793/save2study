# Lộ trình

> Cập nhật: 2026-12-25. Chi tiết yêu cầu xem [project-overview-pdr.md](./project-overview-pdr.md).

| Giai đoạn | Trạng thái | Mục tiêu |
|---|---|---|
| 0. Khởi tạo | Hoàn thành (2026-11-20) | Dựng khung WXT, cấu hình TS/lint/test |
| 1. MVP | Hoàn thành (2026-11-20) | Bôi đen → icon → dịch → lưu kèm ngữ cảnh |
| 2. Học | Hoàn thành (2026-11-20) | Flashcard FSRS, badge, export |
| 3. Mở rộng | Đang làm | Menu chuột phải và phím tắt, ôn điền từ, tô sáng từ (đã xong); Firefox |
| 4. Tùy chọn | Chưa lên kế hoạch | Đồng bộ qua cloud |

## Giai đoạn 0 — Khởi tạo

- Khởi tạo dự án WXT + TypeScript + Preact, pnpm.
- Cấu hình Vitest, `.gitignore`. Kiểm tra tĩnh hiện dùng `pnpm compile` (tsc); ESLint chưa cài.
- **Xong khi:** `pnpm dev` mở được Chrome có extension rỗng chạy; `pnpm test` chạy được.

## Giai đoạn 1 — MVP

- Content script: bắt bôi đen, icon nổi trong Shadow DOM, lấy câu ngữ cảnh.
- Background: message router, provider `google-free` và `openai-compatible`.
- Dexie: bảng `words`, lưu và gộp ngữ cảnh khi trùng; bảng `translationCache`.
- Thẻ dịch với nút "Bỏ lưu".
- Trang options (provider, key, model, base URL, ngôn ngữ đích, domain loại trừ).
- Danh sách từ đã lưu (tìm, sửa, xóa).
- **Xong khi:** đạt toàn bộ tiêu chí chấp nhận MVP trong PDR.
- **Kết quả:** 51 unit test pass; E2E 14 bước pass trên Chromium với endpoint Google thật. Provider AI mới được kiểm bằng unit test (fetch giả lập), chưa chạy với key thật. Plan: [plans/261120-0917-save2study-mvp](../plans/261120-0917-save2study-mvp/plan.md).

## Giai đoạn 2 — Học

- Tích hợp `ts-fsrs`, trang flashcard có phím tắt.
- Badge số từ đến hạn, cập nhật bằng `chrome.alarms`.
- Export/Import JSON; export CSV và định dạng import của Anki.
- **Xong khi:** ôn một phiên 20 thẻ hoàn toàn bằng bàn phím; badge khớp số thẻ đến hạn; file export import lại được không mất dữ liệu.
- **Kết quả:** 77 unit test pass (gồm round-trip JSON vào DB trống và nâng schema v1 → v2); E2E 25 bước pass trên Chromium (ôn bằng bàn phím, badge về 0 sau khi ôn, export JSON/Anki, import lại không tạo trùng). File Anki chưa được thử import vào Anki thật. Plan: [plans/261120-0934-learning-flashcards-export](../plans/261120-0934-learning-flashcards-export/plan.md).

## Bổ sung sau giai đoạn 2 — Dịch câu ngữ cảnh

- Hoàn thành 2026-11-20. Dịch câu theo thời điểm hợp lý cho từng provider, chế độ chỉ dịch cho vùng chọn dài, bản dịch câu trong popup/flashcard/CSV/Anki.
- Thêm nút loa phát âm (Web Speech API, đọc thường/chậm) trong thẻ dịch, flashcard và popup. Sửa lỗi trang ôn tập: phím bấm nhanh trong lúc đang lưu có thể chấm hai lần cùng một thẻ.
- **Kết quả:** 91 unit test pass; E2E 40 bước pass nhiều lần liên tiếp trên Chromium với Google thật (nút "Dịch câu", chế độ chỉ dịch, tự dịch khi lật thẻ, nút loa ở thẻ dịch/popup/flashcard). Phát hành trong v0.2.0. Âm thanh thật của nút loa cần nghe thử thủ công vì trình duyệt headless không phát tiếng. Nhánh AI mới kiểm bằng unit test với phản hồi giả lập. Plan: [plans/261120-1016-sentence-translation](../plans/261120-1016-sentence-translation/plan.md).

## Bổ sung sau giai đoạn 2 — Nâng cấp ôn tập

- Hoàn thành 2026-12-25, chưa phát hành. Giới hạn từ mới mỗi ngày, hoàn tác lần chấm, sửa/xóa từ khi ôn, lịch sử ôn (schema v3), nhắc sao lưu.
- **Kết quả:** 125 unit test pass; kiểm tra trên Chromium gồm phiên ôn đầy đủ, xuất/nhập bản sao lưu và nâng DB v2 → v3. Plan: [plans/261225-1429-review-upgrades](../plans/261225-1429-review-upgrades/plan.md).

## Giai đoạn 3 — Mở rộng

- Đã làm (2026-12-25, chưa phát hành): menu chuột phải và phím tắt, ôn điền từ vào câu, tô từ đã lưu trên trang. 162 unit test pass; kiểm tra trên Chromium gồm trang thường, khung nhúng, ô nhập và trang 20.000 đoạn. Thao tác bấm menu, nhấn phím tắt và chọn chữ trong PDF mới được giả lập, cần thử tay. Plan: [plans/261225-1649-capture-cloze-highlight](../plans/261225-1649-capture-cloze-highlight/plan.md).
- Adapter `anthropic`, `gemini`, `google-cloud`: cân nhắc bỏ, vì Anthropic và Gemini có endpoint tương thích OpenAI. Cần thử với key thật trước khi quyết định.
- Build và kiểm thử cho Firefox.
- **Xong khi:** mỗi provider có test với phản hồi ghi lại; bản Firefox qua được checklist thủ công.

## Giai đoạn 4 — Tùy chọn

- Đồng bộ nhiều máy qua cloud (cần quyết định có backend hay không).

## Quyết định đang chờ

Xem mục "Giả định mặc định" trong [project-overview-pdr.md](./project-overview-pdr.md#8-giả-định-mặc-định-chờ-xác-nhận).
