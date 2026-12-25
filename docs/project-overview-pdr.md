# save2study — Tổng quan dự án & PDR

> Trạng thái: **MVP và giai đoạn 2 đã triển khai**, xem [lộ trình](./project-roadmap.md). Cập nhật: 2026-12-25.

## 1. Mục tiêu

save2study là browser extension giúp người học ngoại ngữ **lưu từ mới ngay khi đọc web** và **ôn lại chúng có hệ thống**.

Luồng cốt lõi: bôi đen từ/cụm từ → icon nổi cạnh vùng chọn → click → hiện bản dịch và lưu từ kèm ngữ cảnh → ôn bằng flashcard lặp lại ngắt quãng (SRS).

## 2. Điểm khác biệt

Thị trường đã có nhiều extension dịch khi bôi đen (Google Translate, Mate Translate, Saladict, Immersive Translate, Readlang, Toucan). save2study tập trung vào:

1. **Lưu kèm ngữ cảnh** — câu chứa từ, URL, tiêu đề trang. Lưu lại cùng một từ sẽ gộp thêm ngữ cảnh mới.
2. **BYOK + custom provider** — người dùng tự mang API key (Google, OpenAI, Anthropic, Gemini) hoặc trỏ tới endpoint OpenAI-compatible bất kỳ (Ollama, LM Studio, OpenRouter, DeepSeek, Groq...). Không cần backend riêng.
3. **Học thật sự** — flashcard dùng thuật toán FSRS, badge báo số từ đến hạn, export Anki.

## 3. Đối tượng người dùng

- Người học ngoại ngữ (chủ yếu tiếng Anh) đọc tài liệu, báo, blog trên trình duyệt.
- Dev / người dùng kỹ thuật muốn dùng model AI của riêng mình hoặc model chạy local.

## 4. Yêu cầu chức năng

| ID | Yêu cầu | Giai đoạn |
|---|---|---|
| F1 | Bôi đen văn bản → hiện icon nổi cạnh vùng chọn | MVP |
| F2 | Click icon → hiện thẻ dịch (nghĩa, IPA, từ loại, ví dụ, nghĩa theo ngữ cảnh) | MVP |
| F3 | Click icon → tự lưu từ + câu ngữ cảnh + URL + tiêu đề; thẻ có nút "Bỏ lưu" | MVP |
| F4 | Từ đã lưu: lưu lại sẽ gộp ngữ cảnh, không tạo bản ghi trùng | MVP |
| F5 | Provider Google (endpoint không chính thức, mặc định khi chưa có key) | MVP |
| F6 | Provider OpenAI-compatible (base URL + key + model) | MVP |
| F7 | Trang options: chọn provider, nhập key/model, ngôn ngữ đích, danh sách domain loại trừ | MVP |
| F8 | Danh sách từ đã lưu: tìm, lọc, xóa, sửa | MVP |
| F9 | Flashcard + FSRS, chấm Again/Hard/Good/Easy | Giai đoạn 2 |
| F10 | Badge trên icon extension hiển thị số từ cần ôn | Giai đoạn 2 |
| F11 | Export/Import JSON, export CSV và Anki | Giai đoạn 2 |
| F12 | Adapter riêng cho Anthropic, Gemini, Google Cloud Translation | Giai đoạn 3 |
| F13 | Menu chuột phải + phím tắt (dự phòng khi icon nổi không hoạt động) | Đã làm |
| F14 | Tô sáng từ đã lưu khi gặp lại trên trang khác, rê chuột xem nghĩa (mặc định tắt) | Đã làm |
| F15 | Bản build cho Firefox | Giai đoạn 3 |
| F16 | Dịch câu ngữ cảnh: AI dịch luôn khi lưu; Google dịch khi bấm "Dịch câu"; tự dịch ở mặt sau flashcard nếu chưa có | Đã làm (sau giai đoạn 2) |
| F17 | Bôi đen dài hơn giới hạn lưu (≤ 500 ký tự): chỉ dịch, không lưu | Đã làm (sau giai đoạn 2) |
| F18 | Nút loa phát âm từ (thường / chậm, như Google Dịch) trong thẻ dịch, mặt trước flashcard và popup danh sách từ | Đã làm (sau giai đoạn 2) |
| F19 | Giới hạn số từ mới đưa vào ôn mỗi ngày (mặc định 10) | Đã làm (sau giai đoạn 2) |
| F20 | Hoàn tác lần chấm, sửa nghĩa và xóa từ ngay trong lúc ôn | Đã làm (sau giai đoạn 2) |
| F21 | Ghi lịch sử từng lần ôn, có trong bản sao lưu JSON | Đã làm (sau giai đoạn 2) |
| F22 | Nhắc sao lưu khi 14 ngày chưa export JSON | Đã làm (sau giai đoạn 2) |
| F23 | Ôn từ đã quen bằng cách điền vào câu đã lưu; mỗi lần ôn đổi câu | Đã làm |

## 5. Yêu cầu phi chức năng

- **Hiệu năng:** content script chạy trên mọi tab nên phải nhẹ; không tải framework UI nặng vào trang.
- **Cô lập giao diện:** UI chèn vào trang nằm trong Shadow DOM, không bị CSS của trang làm vỡ và không làm vỡ trang.
- **Bảo mật:** API key chỉ nằm trong background và `chrome.storage.local`; không bao giờ đưa vào content script.
- **Quyền riêng tư:** chỉ gửi văn bản ra ngoài khi người dùng chủ động dịch (icon, menu, phím tắt) hoặc khi trang ôn tập dịch câu đã lưu còn thiếu bản dịch; có danh sách domain loại trừ; có privacy policy.
- **Offline-first:** dữ liệu từ vựng lưu cục bộ (IndexedDB), xem và ôn được khi không có mạng.
- **Chi phí:** cache kết quả dịch theo khóa (từ chuẩn hóa + cặp ngôn ngữ + provider) để không gọi API lặp lại.

## 6. Ngoài phạm vi (hiện tại)

- Backend, tài khoản người dùng, đồng bộ qua cloud.
- Dịch cả trang hoặc dịch phụ đề video.
- Ứng dụng mobile.
- Google Docs (vẽ bằng canvas). Trình xem PDF của Chrome chỉ hỗ trợ một phần: tra được bằng menu chuột phải nhưng không có câu ngữ cảnh.

## 7. Tiêu chí chấp nhận MVP

- Trên một trang tin tiếng Anh bất kỳ, bôi đen một từ thì icon xuất hiện trong vòng 100 ms và không làm lệch layout trang.
- Click icon hiện thẻ dịch; với provider AI, thẻ có nghĩa theo ngữ cảnh của câu.
- Từ được lưu kèm câu ngữ cảnh và URL; mở danh sách từ thấy ngay.
- Lưu lại cùng từ ở trang khác thì bản ghi có 2 ngữ cảnh, không bị nhân đôi.
- Đổi provider trong options có hiệu lực ngay, không cần reload extension.
- Domain nằm trong danh sách loại trừ không hiện icon.

## 8. Giả định mặc định (chờ xác nhận)

Các quyết định dưới đây đang dùng giá trị đề xuất; sửa tại đây khi chủ dự án chốt khác:

| Quyết định | Mặc định đang dùng |
|---|---|
| Click icon thì làm gì | Hiện thẻ dịch **và** tự lưu; có nút "Bỏ lưu" |
| Ngôn ngữ | Nguồn tự phát hiện, đích mặc định `vi`; thiết kế hỗ trợ nhiều ngôn ngữ |
| Phần "học" | Không nằm trong MVP, làm ở giai đoạn 2 |
| Trình duyệt | Chrome và trình duyệt nhân Chromium (Edge, Cốc Cốc) trước; Firefox giai đoạn 3 |
| Đồng bộ nhiều máy | Export/Import, chưa có cloud sync |
| Provider khi chưa có key | Endpoint Google không chính thức, gắn nhãn "thử nghiệm" |

## 9. Tài liệu liên quan

- [Kiến trúc hệ thống](./system-architecture.md)
- [Chuẩn code](./code-standards.md)
- [Hướng dẫn thiết kế UI](./design-guidelines.md)
- [Lộ trình](./project-roadmap.md)
- [Hướng dẫn build & phát hành](./deployment-guide.md)
- [Tóm tắt codebase](./codebase-summary.md)
