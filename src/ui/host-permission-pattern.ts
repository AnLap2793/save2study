/** `https://api.x.com:8443/v1` → `https://api.x.com/*` (pattern không có port khớp mọi port). */
export function toHostPermissionPattern(baseUrl: string): string | null {
  try {
    const url = new URL(baseUrl.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return `${url.protocol}//${url.hostname}/*`;
  } catch {
    return null;
  }
}
