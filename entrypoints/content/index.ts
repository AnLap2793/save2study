import './saved-word-highlight.css';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { browser } from 'wxt/browser';
import { CONTENT_UI_STYLES } from '../../src/content/content-ui-styles';
import { isActiveFrame, isTopFrame } from '../../src/content/page-frames';
import { readPlainSelectionText, readSelection } from '../../src/content/selection-reader';
import { startSavedWordHighlighting } from '../../src/content/saved-word-highlighting';
import { startSelectionPopup, type SelectionPopup } from '../../src/content/selection-popup-controller';
import type { ActivateSelectionResponse, TabMessage } from '../../src/messaging/message-types';
import { loadPublicSettings, onPublicSettingsChanged, type PublicSettings } from '../../src/storage/settings-store';

interface MountedUi {
  popup: SelectionPopup;
  /** Container trong shadow root và chính shadow host, cho các phần UI khác dùng chung. */
  root: HTMLElement;
  host: HTMLElement;
}

async function mountUi(ctx: ContentScriptContext, getSettings: () => PublicSettings): Promise<MountedUi> {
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
      return { popup: startSelectionPopup(container, shadowHost, getSettings), root: container, host: shadowHost };
    },
    onRemove(mounted) {
      mounted?.popup.stop();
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
  async main(ctx) {
    // Trang bao ngoài của trình xem PDF: vùng chọn nằm trong khung khác, để background mở cửa sổ tra từ.
    if (document.contentType === 'application/pdf') return;

    // Content script chỉ đọc phần settings public (không chứa API key).
    let settings = await loadPublicSettings();
    onPublicSettingsChanged((next) => {
      settings = next;
    });

    let ui: Promise<MountedUi> | undefined;
    const ensureUi = () => (ui ??= mountUi(ctx, () => settings));

    browser.runtime.onMessage.addListener((raw, _sender, sendResponse: (response: ActivateSelectionResponse) => void) => {
      const message = raw as TabMessage;
      if (message.type !== 'activate-selection' || (message.focusedFrameOnly && !isActiveFrame())) return;
      if (!readSelection(settings.maxSelectionLength)) {
        sendResponse({ handled: false, text: readPlainSelectionText() });
        return;
      }
      void ensureUi().then(
        ({ popup }) => sendResponse({ handled: popup.activateSelection() }),
        () => sendResponse({ handled: false, text: readPlainSelectionText() }),
      );
      return true;
    });

    if (isTopFrame()) {
      const { root, host } = await ensureUi();
      const highlighting = startSavedWordHighlighting(root, host, () => settings);
      onPublicSettingsChanged((next) => {
        settings = next;
        highlighting.sync();
      });
      ctx.onInvalidated(() => highlighting.stop());
      return;
    }
    // Khung nhúng thường là quảng cáo hoặc trình soạn thảo: chưa bôi đen thì không chèn gì vào đó.
    const mountOnSelection = () => {
      if (ui) return;
      setTimeout(() => {
        if (!ui && readSelection(settings.maxSelectionLength)) void ensureUi().then(({ popup }) => popup.showIconForSelection());
      }, 0);
    };
    ctx.addEventListener(document, 'mouseup', mountOnSelection, { capture: true });
    ctx.addEventListener(document, 'keyup', mountOnSelection, { capture: true });
  },
});
