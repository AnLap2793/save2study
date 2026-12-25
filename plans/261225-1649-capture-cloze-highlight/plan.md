# Menu chuột phải và phím tắt, ôn điền từ, tô sáng từ đã lưu

Trạng thái: hoàn thành (chưa phát hành) · 2026-12-25 · Nhánh: `feat/capture-and-cloze` (đợt 1), `feat/highlight-saved-words` (đợt 2, nối tiếp)

## Kết quả mong muốn

1. Dịch và lưu được vùng chọn bằng menu chuột phải hoặc phím tắt (mặc định Alt+S), kể cả trong khung nhúng; trong PDF thì dùng menu chuột phải.
2. Từ đã quen được ôn bằng cách nhớ lại từ bị che trong câu từng đọc; mỗi lần ôn đổi sang một câu đã lưu khác.
3. Có thể bật tô sáng từ đã lưu trên trang web, rê chuột vào thì thấy nghĩa. Mặc định tắt.

Ngoài phạm vi: gõ đáp án, nhận dạng biến thể của từ (run/running), tô sáng trong khung nhúng, Google Docs, Firefox.

## Quyết định

- Menu và phím tắt dùng lại đúng luồng của icon. Nơi content script không trả lời (PDF, trang cũ sau khi cập nhật extension) hoặc không đọc được vùng chọn (ô nhập) thì mở cửa sổ `lookup.html` với cùng thẻ dịch.
- Domain loại trừ chặn icon và tô sáng, không chặn menu/phím tắt vì đó là thao tác chủ động.
- Content script chạy trong mọi khung nhưng khung nhúng chỉ dựng UI khi có vùng chọn hợp lệ, để không chèn gì vào quảng cáo hay trình soạn thảo.
- Thẻ điền từ: `state = Review`, `reps ≥ 3`, có nghĩa làm gợi ý, từ khớp nguyên vẹn trong câu. Câu được chọn theo `reps`, không ngẫu nhiên, nên tải lại hay hoàn tác vẫn ra đúng thẻ cũ. Tắt được trong Cài đặt.
- Tô sáng dùng CSS Custom Highlight API: không sửa DOM của trang. Danh sách từ lấy từ background, nghĩa chỉ lấy khi rê chuột, không gọi provider.
- Không đổi schema DB.

## Tiêu chí chấp nhận

- Menu/phím tắt trên trang thường và trong iframe: hiện thẻ, từ được lưu kèm đúng câu. Trong ô nhập và khi không có content script: cửa sổ tra từ hiện nghĩa và lưu.
- Mặt trước thẻ điền từ không lộ từ (chữ, nút loa, các lần lặp trong câu). Bản dịch câu được ghi đúng ngữ cảnh đang hiện.
- Tô sáng tắt thì không quét trang, không gửi message. Bật thì theo kịp nội dung thêm sau, từ mới lưu và từ vừa xóa.
- Type check, unit test, build và kiểm tra trên Chromium đều đạt.

## Quay lui

Không có thay đổi dữ liệu; bỏ nhánh hoặc cài lại bản trước là đủ.
