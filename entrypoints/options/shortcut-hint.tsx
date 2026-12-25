import { useEffect, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { SELECTION_COMMAND } from '../../src/background/selection-command';

/** Cho biết phím tắt đang dùng: Chrome bỏ trống phím nếu extension khác đã chiếm. */
export function ShortcutHint() {
  const [shortcut, setShortcut] = useState<string | null>(null);

  useEffect(() => {
    const read = () => void browser.commands.getAll().then((all) => setShortcut(all.find((c) => c.name === SELECTION_COMMAND)?.shortcut ?? ''));
    read();
    // Người dùng đổi phím ở trang của Chrome rồi quay lại đây.
    window.addEventListener('focus', read);
    return () => window.removeEventListener('focus', read);
  }, []);

  if (shortcut === null) return null;
  return (
    <div class="field">
      <div class="row">
        <span>Phím tắt dịch vùng đang bôi đen: {shortcut ? <kbd>{shortcut}</kbd> : <strong>chưa đặt</strong>}</span>
        <button class="btn btn-small" type="button" onClick={() => void browser.tabs.create({ url: 'chrome://extensions/shortcuts' })}>
          {shortcut ? 'Đổi phím' : 'Đặt phím'}
        </button>
      </div>
      <span class="muted">Hoặc bấm chuột phải vào vùng bôi đen rồi chọn "Dịch … bằng save2study". Trong file PDF chỉ dùng được cách này.</span>
    </div>
  );
}
