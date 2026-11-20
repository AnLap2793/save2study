# Plan: Dịch câu ngữ cảnh & chế độ chỉ dịch

- Status: done
- Created: 2026-11-20
- Branch: `feat/sentence-translation`

## Outcome

Người học xem được bản dịch của câu chứa từ đúng lúc cần, mà không lộ đáp án khi ôn và không tăng request vô ích; bôi đen câu/đoạn dài thì xem được bản dịch mà không làm bẩn danh sách từ.

## Quyết định (đã được chấp nhận)

| Khi nào | Provider AI | Provider Google |
|---|---|---|
| Lúc lưu từ | Dịch câu ngay trong cùng lần gọi (thêm trường `sentenceTranslation` vào JSON) | Không tự dịch; thẻ có nút "Dịch câu" |
| Lúc ôn | Mặt sau thẻ; nếu ngữ cảnh chưa có bản dịch thì tự dịch khi lật rồi lưu lại | Như AI |
| Bôi đen dài (> giới hạn lưu, ≤ 500 ký tự) | Chế độ chỉ dịch, không lưu | Như AI |

- Mặt trước flashcard không bao giờ hiện bản dịch câu.
- Bản dịch câu lưu theo từng ngữ cảnh: `WordContext.sentenceTranslation?` (trường tùy chọn, không cần nâng schema).
- Provider có thêm `translateSentence()`: Google dùng endpoint cũ; AI dùng prompt trả lời thuần văn bản.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | Types, provider `translateSentence`, prompt AI, message `translate-sentence` / `save-sentence-translation` | done |
| 2 | Repository: lưu/gộp/cập nhật bản dịch câu theo ngữ cảnh | done |
| 3 | Content script: mục ngữ cảnh trong thẻ + nút "Dịch câu"; chế độ chỉ dịch cho vùng chọn dài | done |
| 4 | Ôn tập: tự dịch khi lật; popup hiện bản dịch câu; options đổi nhãn giới hạn | done |
| 5 | Export CSV/Anki, import giữ trường mới | done |
| 6 | Test unit + E2E, docs | done |

## Acceptance criteria

1. Provider AI: thẻ dịch hiện bản dịch câu ngay, chỉ 1 request.
2. Provider Google: tra từ chỉ 1 request; bấm "Dịch câu" thì hiện bản dịch và lưu vào đúng ngữ cảnh.
3. Lật flashcard có ngữ cảnh chưa dịch → bản dịch xuất hiện và được lưu; lần sau không gọi lại.
4. Bôi đen 61–500 ký tự → icon chế độ dịch, thẻ chỉ hiện bản dịch, không thêm từ vào danh sách.
5. Export/import giữ `sentenceTranslation`; CSV có cột `context_translation`; Anki mặt sau có bản dịch câu.
6. `pnpm compile`, `pnpm test`, `pnpm build` sạch; E2E cũ vẫn pass.
