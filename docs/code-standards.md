# Chuẩn code

> Cập nhật: 2026-11-20, khớp với code MVP.

## 1. Công nghệ

| Hạng mục | Lựa chọn |
|---|---|
| Framework extension | WXT |
| Ngôn ngữ | TypeScript, `strict: true` |
| UI extension pages | Preact (nhẹ, API giống React) |
| UI trong content script | DOM thuần (`dom-helpers.ts`), render trong Shadow DOM qua `createShadowRootUi` |
| Lưu trữ | Dexie (IndexedDB), `chrome.storage.local` |
| SRS | `ts-fsrs` 6 (bọc trong `src/srs/review-scheduler.ts`) |
| Test | Vitest + `WxtVitest` plugin (fake browser API) + `fake-indexeddb` |
| Package manager | pnpm |

## 2. Cấu trúc thư mục

Xem [codebase-summary.md](./codebase-summary.md#cấu-trúc). Code điểm vào nằm trong `entrypoints/`, logic dùng chung trong `src/`, unit test đặt cạnh file nguồn (`*.test.ts`).

## 3. Quy ước đặt tên

- File: kebab-case, tên dài mô tả rõ nội dung (`context-sentence-extractor.ts`).
- Type/interface: PascalCase. Hàm, biến: camelCase. Hằng số: UPPER_SNAKE_CASE.
- Giá trị `type` của message: kebab-case (`save-word`).
- Mỗi provider một file, tên `<id>-provider.ts`.

## 4. Quy tắc

- File code vượt ~200 dòng thì cân nhắc tách theo trách nhiệm.
- **Không** đưa API key vào content script, log, hay thông báo lỗi.
- **Không** gọi mạng từ content script; mọi request đi qua background.
- Mọi dữ liệu từ provider (đặc biệt JSON do AI trả về) phải validate trước khi dùng hoặc lưu.
- Text từ trang web hiển thị bằng `textContent`, không dùng `innerHTML`.
- Không giữ trạng thái trong biến toàn cục của service worker; đọc lại từ storage.
- Message handler trả lỗi dạng `{ error: { code, message } }`, không throw xuyên qua ranh giới message.
- tsconfig của WXT bật `noUncheckedIndexedAccess`: truy cập phần tử mảng phải xử lý `undefined`.
- Không thêm thư viện nặng vào bundle content script; kiểm tra kích thước bundle khi thêm dependency.
- Comment giải thích *vì sao*, không lặp lại code. Không ghi mã plan/phase vào comment.

## 5. Test

- Unit test cho: chuẩn hóa từ, tách câu ngữ cảnh, parse/validate kết quả AI, gộp ngữ cảnh khi lưu trùng, tính lịch ôn.
- Provider test bằng fetch giả lập phản hồi thật đã ghi lại; không gọi API thật trong CI.
- Test thủ công trước mỗi bản phát hành theo checklist trong [deployment-guide.md](./deployment-guide.md).

## 6. Git

- Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `build:`.
- Không commit `.env`, API key, file `.output/` hoặc `.wxt/`.
