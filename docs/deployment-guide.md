# Hướng dẫn build & phát hành

> Cập nhật: 2026-11-20. Các lệnh `install`, `compile`, `test`, `build` đã chạy thành công; `dev` và `zip` là script WXT chuẩn trong `package.json` nhưng chưa chạy thử.

## 1. Phát triển local

```bash
pnpm install
pnpm dev            # mở Chrome có sẵn extension, tự reload khi sửa code
pnpm compile        # kiểm tra kiểu TypeScript
pnpm test           # unit test (Vitest)
```

Cài thủ công bản build: `pnpm build` → mở `chrome://extensions` → bật Developer mode → **Load unpacked** → chọn thư mục `.output/chrome-mv3`.

Lưu ý: Chrome bản chính thức từ v137 bỏ cờ dòng lệnh `--load-extension`. Muốn tự động hóa test với extension, dùng Chromium của Playwright (`channel: 'chromium'`). "Load unpacked" thủ công vẫn dùng được trên Chrome thường.

## 2. Build bản phát hành

```bash
pnpm build          # Chrome MV3 → .output/chrome-mv3
pnpm zip            # tạo file .zip để upload Chrome Web Store
```

Trước mỗi bản phát hành: tăng `version` trong `package.json` (WXT dùng giá trị này cho manifest).

## 2a. Phát hành trên GitHub

Repo: [AnLap2793/save2study](https://github.com/AnLap2793/save2study) (public, branch mặc định `main`). Mỗi bản phát hành là một GitHub Release có tag `vX.Y.Z` khớp `version` trong `package.json`, đính kèm file zip do `pnpm zip` tạo.

```bash
pnpm zip
git tag -a vX.Y.Z -m "save2study vX.Y.Z"
git push origin vX.Y.Z
gh release create vX.Y.Z .output/save2study-X.Y.Z-chrome.zip --title "save2study vX.Y.Z" --notes-file <ghi-chú.md> --verify-tag
```

Đăng nhập `gh` bằng tài khoản AnLap2793 (`gh auth switch -u AnLap2793` nếu máy có nhiều tài khoản). Bản đầu tiên: [v0.1.0](https://github.com/AnLap2793/save2study/releases/tag/v0.1.0).

## 3. Checklist thủ công trước khi phát hành

- [ ] Bôi đen trên trang tin tiếng Anh: icon hiện đúng vị trí, không lệch layout.
- [ ] Click icon với từng provider đã cấu hình: thẻ dịch hiện đúng; lỗi key sai hiện thông báo dễ hiểu.
- [ ] Lưu cùng một từ ở hai trang: một bản ghi, hai ngữ cảnh.
- [ ] Domain trong danh sách loại trừ không hiện icon.
- [ ] Trang có CSS nặng (ví dụ trang có reset CSS toàn cục): icon và thẻ không bị vỡ.
- [ ] Chế độ sáng/tối hiển thị đúng.
- [ ] Badge hiện số từ đến hạn; ôn hết thì badge biến mất.
- [ ] Trang ôn tập dùng được chỉ bằng bàn phím (Space, 1–4).
- [ ] Export JSON rồi import lại không tạo từ trùng; file Anki import được vào Anki.
- [ ] Google: "Dịch câu" hiện bản dịch và được lưu; AI: bản dịch câu có ngay trong thẻ.
- [ ] Bôi đen cả câu dài: icon chế độ dịch, thẻ chỉ dịch, danh sách từ không đổi.
- [ ] Nút loa đọc đúng từ; bấm lần hai đọc chậm.
- [ ] Không có API key trong log console của trang.

## 4. Chrome Web Store

- Cần tài khoản developer (phí đăng ký một lần).
- **Privacy policy bắt buộc**, vì extension gửi văn bản người dùng chọn tới dịch vụ bên thứ ba. Nội dung tối thiểu:
  - Dữ liệu gửi đi: chỉ văn bản được chọn và câu ngữ cảnh, chỉ khi người dùng click icon.
  - Gửi tới: provider mà người dùng cấu hình.
  - Lưu trữ: cục bộ trên máy người dùng; nhà phát triển không thu thập dữ liệu.
- Điền giải thích cho từng quyền (đặc biệt content script trên `<all_urls>` và `optional_host_permissions`).
- Chuẩn bị: icon 128×128, ít nhất một ảnh chụp màn hình 1280×800, mô tả ngắn.

## 5. Firefox Add-ons (giai đoạn 3)

- Thêm script `zip:firefox` (`wxt zip -b firefox`), upload file zip và source zip nó tạo ra.
- Kiểm tra khác biệt API giữa Chrome và Firefox (service worker vs event page) trước khi nộp.
