# Hướng dẫn thiết kế UI

> Cập nhật: 2026-12-25. Icon nổi, thẻ dịch (`src/content/`) và trang ôn tập (`entrypoints/review/`) đã triển khai.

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

Rộng 340 px (hẹp hơn nếu cửa sổ nhỏ), cao tối đa 70% cửa sổ và không quá 480 px, mở ngay dưới vùng chọn.

```
┌──────────────────────────────────┐
│ serendipity 🔊 /ˌser.ənˈdɪp.ə.ti/│
│ danh từ                          │
│ ──────────────────────────────── │
│ sự tình cờ may mắn               │
│ Trong câu này: phát hiện tình cờ │
│ Câu ngữ cảnh + bản dịch câu      │
│ Các nghĩa · Ví dụ                │
│ ──────────────────────────────── │
│ ✓ Đã lưu       [Bỏ lưu]  [Đóng]  │
└──────────────────────────────────┘
```

- Hàng cuối (trạng thái lưu, "Bỏ lưu", "Đóng") dính đáy thẻ, luôn thấy được dù nội dung phải cuộn.

- Nút loa ngay sau từ (như Google Dịch): bấm lần lẻ đọc tốc độ thường, lần chẵn đọc chậm (0.6×). Đóng thẻ thì dừng đọc. Không hiện nút nếu trình duyệt không hỗ trợ đọc văn bản.
- Thứ tự thông tin: từ + loa + IPA → từ loại → nghĩa chính → nghĩa theo ngữ cảnh (nếu có) → mục "Câu ngữ cảnh" → các nghĩa → ví dụ. Câu đang đọc đứng trước phần đọc thêm.
- Mục "Câu ngữ cảnh": câu gốc in nghiêng, từ được in đậm; bên dưới là bản dịch câu (AI) hoặc nút "Dịch câu" (Google). Lỗi dịch câu hiện thông báo kèm nút "Thử lại".
- **Chế độ chỉ dịch** (bôi đen dài hơn giới hạn lưu): icon hình các dòng chữ thay vì bookmark; thẻ ghi rõ "Bản dịch đoạn (không lưu vào danh sách từ)", hiện đoạn gốc (cuộn nếu dài) và bản dịch, chỉ có nút "Đóng".
- Từ và câu đã lưu từ trước: hiện "✓ Đã có trong danh sách", không có nút "Bỏ lưu" vì lần tra này không thêm gì để hoàn tác.
- Lỗi provider: hiện thông báo ngắn kèm nút "Thử lại" và link mở options; vẫn cho lưu từ chưa có bản dịch.
- Đóng thẻ khi: click ra ngoài, nhấn Esc, cuộn trang xa.
- **Cửa sổ tra từ** (`lookup.html`): cùng thẻ dịch, chiếm trọn cửa sổ 400×520, dùng khi menu hoặc phím tắt không hiện được thẻ trên trang (PDF, ô nhập). Tra tiếp thì dùng lại cửa sổ đang mở. Không đọc được vùng chọn hoặc đoạn quá dài thì hiện hướng dẫn thay cho thẻ.

## 3a. Tô từ đã lưu trên trang

- Nền xanh nhạt và gạch chân, trong suốt để đọc được trên cả nền sáng lẫn tối; không đổi màu chữ của trang.
- Dừng chuột 200 ms trên từ thì hiện ô nhỏ "từ + nghĩa" ngay cạnh; rời chuột, cuộn, bấm hoặc gõ phím thì ẩn. Ô này không nhận chuột nên không che thao tác với trang.
- Không tô trong mã nguồn, ô nhập và vùng soạn thảo.

## 4. Màu sắc & chữ

- Có chế độ sáng và tối, theo `prefers-color-scheme`.
- Định nghĩa màu bằng CSS custom properties trong Shadow DOM, không phụ thuộc CSS của trang.
- Font hệ thống (`system-ui`), cỡ chữ 14 px cho nội dung, 16 px cho từ chính. Đặt `font-size` tuyệt đối để không bị trang co giãn theo.

## 5. Trang ôn tập (flashcard)

- Mặt trước: từ + nút loa + một câu ngữ cảnh (lần đầu là câu mới nhất, mỗi lần chấm lùi về câu cũ hơn), từ trong câu được in đậm và gạch chân. Bấm loa không lật thẻ; khi loa đang được focus, Enter đọc từ còn Space vẫn lật thẻ.
- Thẻ điền từ (từ đã quen): mặt trước là câu đã che mọi chỗ có từ và nghĩa làm gợi ý; không có nút loa vì sẽ đọc ra đáp án. Ô trống rộng cố định để không lộ độ dài từ. Mặt sau giống thẻ thường.
- Mặt sau: đáp án (phiên âm, nghĩa, bản dịch câu) căn giữa như mặt trước, phần đọc thêm căn trái. Gồm phiên âm, từ loại, nghĩa, nghĩa trong câu (nếu có), bản dịch câu, định nghĩa, ví dụ, link về trang gốc.
- Bản dịch câu **không bao giờ** hiện ở mặt trước (lộ đáp án). Nếu chưa có, mặt sau hiện "Đang dịch câu…" rồi bản dịch; lỗi thì hiện nút "Dịch câu" để thử lại.
- Bốn nút chấm điểm Quên / Khó / Được / Dễ (phím 1–4); mỗi nút có màu riêng và hiện khoảng thời gian tới lần ôn kế ("1 phút", "8 ngày"). Hàng nút dính đáy cửa sổ để chấm được mà không phải cuộn.
- Space hoặc Enter lật thẻ; khi đã lật, Space/Enter chấm "Được" (giống Anki). Nếu đang focus một nút hoặc link (vd. Tab tới nút "Khó") thì Space/Enter kích hoạt đúng phần tử đó.
- Đầu trang hiện "Đã ôn N · còn M" và thanh tiến độ; hết thẻ thì cho biết khi nào có từ kế tiếp, còn bao nhiêu từ mới đang chờ, kèm nút "Kiểm tra lại".
- Đã chấm ít nhất một thẻ thì đầu trang có nút "Hoàn tác" (phím Z hoặc Ctrl+Z). Hoàn tác đưa thẻ về mặt sau để chấm lại, và lùi được nhiều lần trong phiên.
- Cuối mặt sau có "Sửa nghĩa" và "Xóa từ" (có hộp xác nhận). Khi đang gõ trong ô sửa nghĩa, không phím nào được chấm hay hoàn tác.

## 5a. Popup danh sách từ

- Khung cao cố định 580 px (Chrome giới hạn popup ở 600 px), chỉ danh sách cuộn.
- Dải ôn tập: "N từ cần ôn" với nút "Ôn tập"; khi đã ôn hết thì hiện thời gian tới từ kế tiếp, không có nút. Có từ mới vượt giới hạn trong ngày thì thêm "N từ mới đang chờ".
- Nhắc sao lưu nằm dưới dải ôn tập, viền màu cảnh báo, có "Sao lưu" (mở mục Dữ liệu trong Cài đặt) và "Để sau".
- Mỗi dòng: mũi tên mở rộng, từ, từ loại, nghĩa (một dòng), lần ôn kế ("Từ mới", "Đến hạn", "3 ngày nữa") và nút loa. Bấm loa không mở/đóng dòng từ.
- Mở rộng: phiên âm, các nghĩa, ngữ cảnh mới nhất trước, nút sửa nghĩa và xóa.
- Số từ trên đầu là tổng số, không đổi khi tìm kiếm. Chưa có từ nào thì chỉ hiện ba bước hướng dẫn.

## 5b. Trang cài đặt

- Thanh lưu dính đáy, báo "Có thay đổi chưa lưu". "Lưu và thử dịch" luôn lưu trước khi thử để kết quả khớp với form.

## 6. Khả năng truy cập

- Icon và nút có `aria-label`; phần tử đang focus bằng bàn phím có viền rõ.
- Thẻ dịch dùng `role="dialog"`, focus được bằng bàn phím, Esc để đóng.
- Độ tương phản chữ đạt tối thiểu WCAG AA (4.5:1).
- Tôn trọng `prefers-reduced-motion`: tắt animation khi người dùng yêu cầu.
