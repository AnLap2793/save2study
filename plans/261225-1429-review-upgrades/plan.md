# Nâng cấp ôn tập: giới hạn từ mới, hoàn tác, lịch sử ôn, nhắc sao lưu

Trạng thái: hoàn thành (chưa phát hành) · 2026-12-25

## Kết quả mong muốn

1. Mỗi ngày chỉ đưa vào ôn tối đa N từ mới (mặc định 10, chỉnh 0–999 trong Cài đặt); từ ôn lại không giới hạn.
2. Trang ôn tập hoàn tác được các lần chấm trong phiên (nút + phím Z / Ctrl+Z), sửa nghĩa và xóa từ ở mặt sau.
3. Mỗi lần chấm được ghi lại (`reviewLogs`), có trong bản sao lưu JSON và import lại được.
4. Popup nhắc sao lưu khi đã 14 ngày chưa export JSON và dữ liệu có thay đổi.

Ngoài phạm vi: màn hình thống kê, tối ưu tham số FSRS, học thêm quá giới hạn trong ngày.

## Quyết định

- Dexie v3 chỉ thêm bảng `reviewLogs: ++id, wordId, reviewedAt`; không sửa bảng `words`. Bản ghi: `{ wordId, reviewedAt, grade, before: StoredCard }`. `before` đủ để hoàn tác và để tính FSRS về sau.
- "Từ mới" là thẻ `state = 0`. Số từ mới đã học hôm nay = số log từ 0 giờ địa phương có `before.state = 0`, nên hoàn tác tự trả lại hạn mức.
- Một hàm `loadReviewPlan` quyết định danh sách ôn cho cả badge, popup và trang ôn tập, để ba nơi không lệch số.
- Xóa từ thì xóa luôn log của từ đó.
- JSON export giữ `version: 1`; mỗi từ có thêm trường tùy chọn `reviews`. Import gộp log theo `reviewedAt`.
- Trạng thái sao lưu nằm ở key `backupState` riêng trong `storage.local`, để lưu Cài đặt không ghi đè.

## Tiêu chí chấp nhận

- 40 từ mới, giới hạn 10: badge, popup, trang ôn tập đều là 10; chấm hết thì popup báo 30 từ mới chờ.
- Chấm rồi hoàn tác: `srs` trở lại y hệt, log bị xóa, thẻ hiện lại ở mặt sau.
- Gõ 1–4, Space, Z trong ô sửa nghĩa không chấm hay hoàn tác.
- Nâng v2 → v3 giữ nguyên mọi từ. Export rồi import vào DB trống giữ nguyên lịch sử; import hai lần không nhân đôi.
- Type check, unit test, build và kiểm tra trên Chromium đều đạt.

## Rủi ro và quay lui

Sau khi DB lên v3, bản extension cũ có thể không mở được DB. Cần export JSON trước khi cập nhật; quay lui bằng cách cài bản cũ sạch rồi import JSON.
