# Hướng dẫn thiết kế UI

> Cập nhật: 2026-11-20. Icon nổi, thẻ dịch (`src/content/`) và trang ôn tập (`entrypoints/review/`) đã triển khai.

## 1. Nguyên tắc

- **Không làm phiền:** icon nhỏ, chỉ xuất hiện khi bôi đen, tự ẩn khi bỏ chọn, cuộn hoặc nhấn Esc.
- **Một click là đủ:** click icon vừa hiện bản dịch vừa lưu từ.
- **Không phá trang:** mọi UI chèn vào trang nằm trong Shadow DOM, `position: fixed`, không làm thay đổi layout.

## 2. Icon nổi

- Kích thước 26×26 px, bo tròn, có bóng nhẹ để nổi trên mọi nền.
- Vị trí: góc dưới-phải vùng chọn, cách 6 px; lật lên trên hoặc sang trái khi sát mép viewport.
- `z-index: 2147483647`.
- Trạng thái: bình thường; **đã lưu** (đổi màu xanh lá) nếu từ đã có trong kho. Trạng thái đang tải hiển thị bằng spinner trong thẻ dịch, không trên icon.
- Hover có tooltip "Dịch & lưu".

## 3. Thẻ dịch

Rộng tối đa 320 px, mở ngay dưới icon.

```
┌──────────────────────────────────┐
│ serendipity   /ˌser.ənˈdɪp.ə.ti/ │
│ danh từ                          │
│ ──────────────────────────────── │
│ sự tình cờ may mắn               │
│ Trong câu này: "phát hiện tình   │
│ cờ mà có lợi"                    │
│ ──────────────────────────────── │
│ ✓ Đã lưu        [Bỏ lưu]  [⚙]    │
└──────────────────────────────────┘
```

- Thứ tự thông tin: từ + IPA → từ loại → nghĩa chính → nghĩa theo ngữ cảnh (nếu có) → ví dụ (thu gọn).
- Lỗi provider: hiện thông báo ngắn kèm nút "Thử lại" và link mở options; vẫn cho lưu từ chưa có bản dịch.
- Đóng thẻ khi: click ra ngoài, nhấn Esc, cuộn trang xa.

## 4. Màu sắc & chữ

- Có chế độ sáng và tối, theo `prefers-color-scheme`.
- Định nghĩa màu bằng CSS custom properties trong Shadow DOM, không phụ thuộc CSS của trang.
- Font hệ thống (`system-ui`), cỡ chữ 14 px cho nội dung, 16 px cho từ chính. Đặt `font-size` tuyệt đối để không bị trang co giãn theo.

## 5. Trang ôn tập (flashcard)

- Mặt trước: từ + câu ngữ cảnh gần nhất, từ trong câu được in đậm và gạch chân.
- Mặt sau: phiên âm, từ loại, nghĩa, nghĩa trong câu (nếu có), định nghĩa, ví dụ, link về trang gốc.
- Bốn nút chấm điểm Quên / Khó / Được / Dễ (phím 1–4); mỗi nút hiện khoảng thời gian tới lần ôn kế ("1 phút", "8 ngày").
- Space hoặc Enter lật thẻ; khi đã lật, Space/Enter chấm "Được" (giống Anki).
- Đầu trang hiện "Đã ôn N · còn M"; hết thẻ thì hiện thông báo hoàn thành.
- Popup có dải "N từ đến hạn ôn" với nút "Ôn tập" (tắt khi không có từ đến hạn).

## 6. Khả năng truy cập

- Icon và nút có `aria-label`.
- Thẻ dịch dùng `role="dialog"`, focus được bằng bàn phím, Esc để đóng.
- Độ tương phản chữ đạt tối thiểu WCAG AA (4.5:1).
- Tôn trọng `prefers-reduced-motion`: tắt animation khi người dùng yêu cầu.
