/**
 * Chuẩn hóa text bôi đen thành khóa chống trùng:
 * gộp khoảng trắng, bỏ dấu câu ở hai đầu, chữ thường.
 * Giữ nguyên dấu tiếng Việt và ký tự Unicode khác.
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, '')
    .toLocaleLowerCase();
}

/** Gộp khoảng trắng để hiển thị/lưu text gốc gọn gàng. */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
