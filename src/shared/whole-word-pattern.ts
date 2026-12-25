/** Chữ, dấu kết hợp và số: các ký tự tạo nên một từ. `\b` của regex không hiểu chữ có dấu. */
export const WORD_CHAR_CLASS = '[\\p{L}\\p{M}\\p{N}]';

/** Các hệ chữ viết liền không có dấu cách: không xét được ranh giới từ nên chấp nhận khớp ở bất kỳ đâu. */
const UNSPACED_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

const WORD_CHAR = new RegExp(WORD_CHAR_CLASS, 'u');

export function usesUnspacedScript(text: string): boolean {
  return UNSPACED_SCRIPT.test(text);
}

/** Biểu thức khớp đúng chuỗi này; khoảng trắng khớp mọi kiểu ngắt dòng trong mã nguồn HTML. */
export function literalPattern(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&').replace(/\s+/g, '\\s+');
}

/** Như literalPattern nhưng không khớp khi chuỗi chỉ là một phần của từ dài hơn ("cat" trong "concatenate"). */
export function wholeWordPattern(text: string): string {
  const needsBoundary = (char: string | undefined) => char !== undefined && WORD_CHAR.test(char) && !UNSPACED_SCRIPT.test(char);
  const chars = [...text];
  const before = needsBoundary(chars[0]) ? `(?<!${WORD_CHAR_CLASS})` : '';
  const after = needsBoundary(chars[chars.length - 1]) ? `(?!${WORD_CHAR_CLASS})` : '';
  return `${before}${literalPattern(text)}${after}`;
}
