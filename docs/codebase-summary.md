# Tóm tắt codebase

> Cập nhật: 2026-11-20 — giai đoạn 0, 1 (MVP) và 2 (học) đã triển khai.

## Công nghệ

WXT 0.21 (Chrome MV3) · TypeScript strict · Preact 10 (trang extension) · DOM thuần trong Shadow DOM (content script) · Dexie 4 (IndexedDB) · ts-fsrs 6 (lặp lại ngắt quãng) · Vitest 5 + `fake-indexeddb` + fake browser của WXT. Quản lý gói bằng pnpm.

## Cấu trúc

```
entrypoints/                 điểm vào WXT (mỗi file/thư mục = một phần của extension)
  background.ts              service worker: nhận message, alarm cập nhật badge
  content/index.ts           gắn shadow root UI vào mọi trang, khởi động selection-popup-controller
  options/                   trang cài đặt (Preact): provider, key, ngôn ngữ, số từ mới mỗi ngày, domain loại trừ, export/import
  popup/                     popup: số từ cần ôn + nút ôn tập, nhắc sao lưu, danh sách từ kèm lần ôn kế, tìm kiếm, sửa nghĩa, xóa
  review/                    trang ôn tập flashcard (Space lật, phím 1–4 chấm, Z hoàn tác, sửa/xóa từ, tự dịch câu khi lật); use-review-session giữ trạng thái phiên
src/
  background/
    message-router.ts        xử lý từng loại message, không bao giờ throw (trả { error })
    translation-service.ts   provider + cache dịch
    badge-updater.ts         đếm từ cần ôn, đặt badge trên icon
  content/
    selection-popup-controller.ts  luồng bôi đen → icon → dịch → tự lưu → bỏ lưu
    selection-reader.ts      đọc/phân loại vùng chọn: lưu (ngắn) hoặc chỉ dịch (≤ 500 ký tự)
    context-sentence-extractor.ts  lấy câu chứa từ bằng Intl.Segmenter
    context-sentence-section.ts  mục câu ngữ cảnh + nút "Dịch câu" trong thẻ
    speaker-button.ts        nút loa (DOM thuần) trong thẻ dịch
    floating-icon.ts, translation-card.ts, popup-positioning.ts, dom-helpers.ts, content-ui-styles.ts
  messaging/                 kiểu message dùng chung + sendMessage có kiểu
  providers/                 TranslationProvider, google-free, openai-compatible, prompt/parse JSON AI
  storage/                   settings-store, vocabulary-database (Dexie, schema v3), vocabulary-repository, review-repository (kế hoạch ôn, lịch sử, hoàn tác), backup-reminder, translation-cache
  srs/                       review-scheduler (bọc ts-fsrs), review-queue (hàng đợi phiên), review-keys (phím tắt), highlight-word-in-sentence
  data-transfer/             vocabulary-export (JSON/CSV/Anki), vocabulary-import (kiểm tra + gộp), download-export (tải file, ghi nhận sao lưu)
  shared/                    translation-types, normalize-text, pronunciation (Web Speech API, chọn giọng)
  ui/                        CSS trang extension, preset provider, host-permission-pattern, safe-href, speaker-button và meaning-edit-form (Preact)
public/icon/                 icon PNG 16–128
```

Unit test nằm cạnh file nguồn (`*.test.ts`).

## Luồng chính

1. `selection-popup-controller` nghe `mouseup` / `keyup` (Shift), đọc vùng chọn, kiểm tra domain loại trừ rồi hiện icon. Nó hỏi `get-word-status` để đổi màu icon nếu từ đã lưu.
2. Click icon → lấy câu ngữ cảnh → `translate` → hiện thẻ → `save-word` (tự lưu, kể cả khi dịch lỗi).
3. "Bỏ lưu" gửi `unsave-word` kèm kết quả lưu để hoàn tác chính xác (xóa từ mới hoặc gỡ ngữ cảnh vừa thêm).
4. Popup, trang ôn tập và trang cài đặt đọc/ghi Dexie trực tiếp (cùng origin extension), rồi gửi `refresh-badge` để background cập nhật badge.
5. Ôn tập: `loadReviewPlan` lấy từ có `srs.due <= now` (từ mới theo giới hạn mỗi ngày), chấm bằng FSRS và ghi `reviewLogs`, thẻ đến hạn lại trong 20 phút được xếp cuối hàng đợi.
6. Dịch câu ngữ cảnh: AI trả về cùng lần tra; Google qua nút "Dịch câu"; flashcard tự dịch khi lật nếu thiếu. Bản dịch lưu trong `WordContext.sentenceTranslation`.

## Tài liệu

| File | Nội dung |
|---|---|
| [project-overview-pdr.md](./project-overview-pdr.md) | Mục tiêu, yêu cầu, tiêu chí chấp nhận, giả định đang chờ xác nhận |
| [system-architecture.md](./system-architecture.md) | Thành phần, hợp đồng message, provider, schema lưu trữ, bảo mật |
| [code-standards.md](./code-standards.md) | Công nghệ, quy ước code và test |
| [design-guidelines.md](./design-guidelines.md) | Icon nổi, thẻ dịch, flashcard, khả năng truy cập |
| [project-roadmap.md](./project-roadmap.md) | Các giai đoạn và điều kiện hoàn thành |
| [deployment-guide.md](./deployment-guide.md) | Lệnh dev/build, checklist phát hành, Chrome Web Store |
