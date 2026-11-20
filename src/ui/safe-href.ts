/** Chỉ cho phép link http(s) để không mở URL lạ (javascript:, data:) từ dữ liệu đã lưu hoặc import. */
export function safeHref(url: string): string | undefined {
  return /^https?:\/\//i.test(url) ? url : undefined;
}
