export function isTopFrame(): boolean {
  return window === window.top;
}

/** Hostname của khung này và mọi trang chứa nó: loại trừ một trang thì khung nhúng trong trang đó cũng bị loại trừ. */
export function frameHostnames(): string[] {
  const ancestors = Array.from(location.ancestorOrigins ?? [], (origin) => (URL.canParse(origin) ? new URL(origin).hostname : ''));
  return [location.hostname, ...ancestors];
}

/**
 * Phím tắt được gửi tới mọi khung của tab, chỉ khung người dùng đang thao tác được xử lý.
 * Trang ngoài cùng nhận cả khi focus đang ở thanh địa chỉ.
 */
export function isActiveFrame(): boolean {
  const focusInChildFrame = document.activeElement?.matches('iframe, frame') ?? false;
  return !focusInChildFrame && (isTopFrame() || document.hasFocus());
}
