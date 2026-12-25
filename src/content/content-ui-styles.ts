/** CSS chèn vào shadow root; dùng biến màu riêng, không phụ thuộc CSS của trang. */
export const CONTENT_UI_STYLES = `
:host { all: initial; }
[hidden] { display: none !important; }
.s2s-root {
  --s2s-bg: #ffffff;
  --s2s-fg: #1c1f24;
  --s2s-muted: #5d6470;
  --s2s-border: #dde1e7;
  --s2s-accent: #2563eb;
  --s2s-accent-fg: #ffffff;
  --s2s-success: #15803d;
  --s2s-danger: #b91c1c;
  --s2s-shadow: 0 6px 24px rgba(15, 23, 42, 0.18);
  font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--s2s-fg);
}
@media (prefers-color-scheme: dark) {
  .s2s-root {
    --s2s-bg: #1f2329;
    --s2s-fg: #e8eaed;
    --s2s-muted: #a3a9b3;
    --s2s-border: #39404a;
    --s2s-accent: #60a5fa;
    --s2s-accent-fg: #0b1220;
    --s2s-success: #4ade80;
    --s2s-danger: #f87171;
    --s2s-shadow: 0 6px 24px rgba(0, 0, 0, 0.5);
  }
}
.s2s-icon, .s2s-card, .s2s-tip { position: fixed; z-index: 2147483647; box-sizing: border-box; }
.s2s-icon {
  width: 26px; height: 26px; padding: 4px; border-radius: 50%;
  border: 1px solid var(--s2s-border); background: var(--s2s-bg); color: var(--s2s-accent);
  box-shadow: var(--s2s-shadow); cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.s2s-icon:hover, .s2s-icon:focus-visible { background: var(--s2s-accent); color: var(--s2s-accent-fg); }
.s2s-root button:focus-visible { outline: 2px solid var(--s2s-accent); outline-offset: 2px; }
.s2s-icon svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.s2s-icon[data-saved="true"] { color: var(--s2s-success); }
.s2s-card {
  width: 340px; max-width: calc(100vw - 16px); max-height: min(70vh, 480px); overflow: auto; overscroll-behavior: contain;
  padding: 12px 14px 0; border-radius: 10px;
  border: 1px solid var(--s2s-border); background: var(--s2s-bg); box-shadow: var(--s2s-shadow);
}
/* Thẻ nhận focus bằng code để Esc hoạt động; không cần viền focus của trình duyệt. */
.s2s-card:focus { outline: none; }
.s2s-tip {
  max-width: min(320px, calc(100vw - 16px)); padding: 6px 10px; border-radius: 8px; pointer-events: none; overflow-wrap: anywhere;
  border: 1px solid var(--s2s-border); background: var(--s2s-bg); box-shadow: var(--s2s-shadow);
}
.s2s-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
.s2s-word { font-size: 16px; font-weight: 600; word-break: break-word; }
.s2s-speaker {
  width: 24px; height: 24px; padding: 3px; border: 0; border-radius: 50%; background: transparent;
  color: var(--s2s-accent); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; align-self: center;
}
.s2s-speaker:hover { background: var(--s2s-border); }
.s2s-speaker svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.s2s-phonetic, .s2s-pos, .s2s-meta { color: var(--s2s-muted); font-size: 13px; }
.s2s-pos { font-style: italic; width: 100%; }
.s2s-divider { border: 0; border-top: 1px solid var(--s2s-border); margin: 8px 0; }
.s2s-meaning { font-size: 17px; font-weight: 600; line-height: 1.35; }
.s2s-context { margin-top: 6px; }
.s2s-label { color: var(--s2s-muted); font-size: 12px; font-weight: 600; margin-top: 10px; }
.s2s-card > .s2s-label { margin: 0 0 4px; }
.s2s-list { margin: 2px 0 0; padding-left: 18px; }
.s2s-error { color: var(--s2s-danger); }
.s2s-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.s2s-sentence { color: var(--s2s-muted); font-style: italic; }
.s2s-sentence b { color: var(--s2s-fg); font-style: normal; }
.s2s-sentence-translation { margin-top: 4px; }
.s2s-btn-inline { padding: 2px 8px; font-size: 12px; }
.s2s-passage-original { color: var(--s2s-muted); max-height: 7.5em; overflow-y: auto; }
.s2s-passage-translation { font-size: 15px; }
.s2s-clamp { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
/* Dính đáy thẻ: trạng thái lưu và "Bỏ lưu" luôn thấy được dù nội dung phải cuộn. */
.s2s-footer {
  position: sticky; bottom: 0; display: flex; align-items: center; gap: 8px; margin: 10px -14px 0; padding: 8px 14px;
  border-top: 1px solid var(--s2s-border); background: var(--s2s-bg);
}
.s2s-loading { padding-bottom: 12px; }
.s2s-status { flex: 1; font-size: 13px; }
.s2s-status[data-state="saved"], .s2s-status[data-state="already-saved"] { color: var(--s2s-success); }
.s2s-btn {
  font: inherit; font-size: 13px; padding: 4px 10px; border-radius: 6px; cursor: pointer;
  border: 1px solid var(--s2s-border); background: transparent; color: var(--s2s-fg);
}
.s2s-btn:hover { border-color: var(--s2s-accent); color: var(--s2s-accent); }
.s2s-spinner {
  width: 14px; height: 14px; border-radius: 50%; display: inline-block; vertical-align: -2px; margin-right: 6px;
  border: 2px solid var(--s2s-border); border-top-color: var(--s2s-accent); animation: s2s-spin .8s linear infinite;
}
@keyframes s2s-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .s2s-spinner { animation: none; } }
`;
