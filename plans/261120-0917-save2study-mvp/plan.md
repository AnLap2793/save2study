# Plan: save2study MVP

- Status: done
- Created: 2026-11-20
- Scope: Giai đoạn 0 (khởi tạo) + Giai đoạn 1 (MVP) trong [project-roadmap](../../docs/project-roadmap.md)
- Nguồn yêu cầu: [project-overview-pdr](../../docs/project-overview-pdr.md), [system-architecture](../../docs/system-architecture.md)

## Outcome

Extension Chrome MV3 chạy được: bôi đen từ → icon nổi → click → thẻ dịch hiện bản dịch và từ được tự lưu kèm câu ngữ cảnh; có trang options cấu hình provider và trang danh sách từ đã lưu.

## Ràng buộc

- WXT + TypeScript strict + Preact + Dexie + Vitest, pnpm.
- Không backend; API key chỉ ở background + `chrome.storage.local`.
- Content script nhẹ: UI icon/thẻ viết bằng DOM thuần trong Shadow DOM.
- Dùng các giả định mặc định trong PDR mục 8.

## Ngoài phạm vi

Flashcard/FSRS, badge, export (giai đoạn 2); adapter Anthropic/Gemini/Google Cloud, menu chuột phải, tô sáng, Firefox (giai đoạn 3).

## Phases

| # | Phase | Status | File |
|---|---|---|---|
| 1 | Khởi tạo dự án WXT | done | [phase-01](./phase-01-project-scaffold.md) |
| 2 | Lõi dùng chung: types, chuẩn hóa, storage | done | [phase-02](./phase-02-shared-core-and-storage.md) |
| 3 | Providers + background | done | [phase-03](./phase-03-providers-and-background.md) |
| 4 | Content script: icon nổi + thẻ dịch | done | [phase-04](./phase-04-content-script-ui.md) |
| 5 | Options + danh sách từ (popup) | done | [phase-05](./phase-05-options-and-word-list.md) |
| 6 | Kiểm thử, build, cập nhật docs | done | [phase-06](./phase-06-verify-and-docs.md) |

Phụ thuộc: 1 → 2 → (3, 4, 5) → 6.

## Acceptance criteria

1. `pnpm compile` (tsc) sạch lỗi, `pnpm test` pass, `pnpm build` tạo `.output/chrome-mv3`.
2. Unit test phủ: chuẩn hóa từ, tách câu ngữ cảnh, parse/validate JSON AI, gộp ngữ cảnh khi lưu trùng, parse phản hồi Google.
3. Domain loại trừ không hiện icon; vùng chọn quá dài không hiện icon.
4. Lưu cùng từ 2 lần ở 2 URL → 1 bản ghi, 2 ngữ cảnh.
5. Đổi provider trong options có hiệu lực ở lần dịch kế tiếp, không cần reload.
6. Content script không đọc/nhận API key.
