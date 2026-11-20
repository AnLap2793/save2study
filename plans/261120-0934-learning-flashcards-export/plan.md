# Plan: Giai đoạn 2 — Học (flashcard, badge, export)

- Status: done
- Created: 2026-11-20
- Scope: Giai đoạn 2 trong [project-roadmap](../../docs/project-roadmap.md); yêu cầu F9–F11 trong [PDR](../../docs/project-overview-pdr.md)
- Phụ thuộc: [plan MVP](../261120-0917-save2study-mvp/plan.md) (done)

## Outcome

Người dùng ôn từ đã lưu bằng flashcard lặp lại ngắt quãng (FSRS) hoàn toàn bằng bàn phím; icon extension có badge số từ đến hạn; dữ liệu export/import được (JSON) và export được sang CSV và Anki.

## Quyết định

- Thư viện `ts-fsrs` 6, tham số mặc định (retention 0.9, bật fuzz).
- Trạng thái thẻ lưu trong `WordEntry.srs` (ngày dạng epoch ms); index `srs.due`. Dexie `version(2)` bổ sung `srs` cho từ cũ (due = createdAt) — chỉ thêm trường, không xóa dữ liệu.
- Từ mới đến hạn ngay; chưa giới hạn số từ mới mỗi ngày.
- Mặt trước thẻ: từ + câu ngữ cảnh (từ được tô đậm). Mặt sau: nghĩa, phiên âm, từ loại, định nghĩa, ví dụ, link nguồn.
- Trong phiên, thẻ chấm "Again"/thẻ còn học trong vài phút được xếp lại cuối hàng đợi.
- Badge cập nhật: khi khởi động, `chrome.alarms` mỗi 30 phút, sau lưu/bỏ lưu (background), và khi trang extension gửi `refresh-badge` (sau ôn, xóa, import).
- Import JSON gộp theo khóa (normalized + sourceLang + targetLang): hợp ngữ cảnh, hợp tag, giữ nghĩa hiện có, giữ trạng thái SRS có `last_review` mới hơn.
- Anki: file `.txt` tab-separated có header `#separator`, `#html:true`, `#notetype`, `#deck`, `#tags column`.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | SRS core: `review-scheduler.ts`, schema v2, saveWord khởi tạo thẻ, query thẻ đến hạn | done |
| 2 | Badge: `badge-updater.ts`, alarms, message `refresh-badge` | done |
| 3 | Trang ôn tập `entrypoints/review/` | done |
| 4 | Export/Import: `vocabulary-export.ts` (JSON, CSV, Anki), `vocabulary-import.ts`, UI trong options | done |
| 5 | Popup: số từ đến hạn + nút "Ôn tập" | done |
| 6 | Test (unit + E2E), docs | done |

## Acceptance criteria

1. Ôn một phiên 20 thẻ chỉ bằng bàn phím (Space lật, 1–4 chấm); thẻ chấm xong biến khỏi danh sách đến hạn theo lịch FSRS.
2. Badge khớp số thẻ đến hạn sau khi lưu từ mới, sau khi ôn, sau khi xóa.
3. Export JSON rồi import vào DB trống → dữ liệu giống hệt (trừ `id`). Import file trùng không tạo bản ghi trùng.
4. CSV mở được bằng Excel (UTF-8 BOM, quote đúng RFC 4180); file Anki có header hợp lệ, HTML được escape.
5. `pnpm compile`, `pnpm test`, `pnpm build` sạch; E2E cũ vẫn pass.

## Rủi ro

- Nâng schema Dexie trên dữ liệu người dùng: upgrade chỉ thêm trường; export JSON là đường sao lưu.
- `ts-fsrs` khai báo `engines.node >= 24` nhưng chạy trong trình duyệt; test trên Node 22 vẫn chạy (đã thử).
