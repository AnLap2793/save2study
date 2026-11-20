# Phase 01 — Khởi tạo dự án WXT

## Yêu cầu
- `package.json` tên `save2study`, scripts: `dev`, `build`, `zip`, `compile`, `test`, `postinstall: wxt prepare`.
- `wxt.config.ts`: module Preact (`@wxt-dev/module-react` không dùng; cấu hình Vite preset Preact), manifest name/description/permissions theo system-architecture mục 7 (bỏ `contextMenus`, `alarms` vì chưa dùng).
- `tsconfig.json` extends `.wxt/tsconfig.json`, strict.
- `vitest.config.ts` dùng `WxtVitest()`.
- `.gitignore`: `node_modules`, `.output`, `.wxt`, `.env*`.
- Icon PNG 16/32/48/128 trong `public/icon/`.

## Xác minh
`pnpm install` thành công, `pnpm compile` chạy được.

## Rủi ro
Phiên bản WXT mới có thể đổi API — kiểm tra bằng `wxt --version` và type thật trong `node_modules`.
