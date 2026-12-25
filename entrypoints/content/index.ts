import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { browser } from 'wxt/browser';
import { CONTENT_UI_STYLES } from '../../src/content/content-ui-styles';
import { isActiveFrame, isTopFrame } from '../../src/content/page-frames';
import { readPlainSelectionText, readSelection } from '../../src/content/selection-reader';
import { startSelectionPopup, type SelectionPopup } from '../../src/content/selection-popup-controller';
import type { ActivateSelectionResponse, TabMessage } from '../../src/messaging/message-types';
import { loadPublicSettings, onPublicSettingsChanged, type PublicSettings } from '../../src/storage/settings-store';

async function mountPopup(ctx: ContentScriptContext, getSettings: () => PublicSettings): Promise<SelectionPopup> {
  const ui = await createShadowRootUi(ctx, {
    name: 'save2study-ui',
    position: 'inline',
    anchor: 'body',
    append: 'last',
    onMount(container, shadow, shadowHost) {
      const style = document.createElement('style');
      style.textContent = CONTENT_UI_STYLES;
      shadow.append(style);
      container.classList.add('s2s-root');
      return startSelectionPopup(container, shadowHost, getSettings);
    },
    onRemove(popup) {
      popup?.stop();
    },
  });
  ui.mount();
  if (!ui.mounted) throw new Error('save2study: không dựng được giao diện trên trang này');
  return ui.mounted;
}

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  runAt: 'document_idle',
  cssInjectionMode: 'ui',
  async main(ctx) {
    // Trang bao ngoài của trình xem PDF: vùng chọn nằm trong khung khác, để background mở cửa sổ tra từ.
    if (document.contentType === 'application/pdf') return;

    // Content script chỉ đọc phần settings public (không chứa API key).
    let settings = await loadPublicSettings();
    onPublicSettingsChanged((next) => {
      settings = next;
    });

    let popup: Promise<SelectionPopup> | undefined;
    const ensurePopup = () => (popup ??= mountPopup(ctx, () => settings));

    browser.runtime.onMessage.addListener((raw, _sender, sendResponse: (response: ActivateSelectionResponse) => void) => {
      const message = raw as TabMessage;
      if (message.type !== 'activate-selection' || (message.focusedFrameOnly && !isActiveFrame())) return;
      if (!readSelection(settings.maxSelectionLength)) {
        sendResponse({ handled: false, text: readPlainSelectionText() });
        return;
      }
      void ensurePopup().then(
        (p) => sendResponse({ handled: p.activateSelection() }),
        () => sendResponse({ handled: false, text: readPlainSelectionText() }),
      );
      return true;
    });

    if (isTopFrame()) {
      await ensurePopup();
      return;
    }
    // Khung nhúng thường là quảng cáo hoặc trình soạn thảo: chưa bôi đen thì không chèn gì vào đó.
    const mountOnSelection = () => {
      if (popup) return;
      setTimeout(() => {
        if (!popup && readSelection(settings.maxSelectionLength)) void ensurePopup().then((p) => p.showIconForSelection());
      }, 0);
    };
    ctx.addEventListener(document, 'mouseup', mountOnSelection, { capture: true });
    ctx.addEventListener(document, 'keyup', mountOnSelection, { capture: true });
  },
});
