import { CONTENT_UI_STYLES } from '../../src/content/content-ui-styles';
import { startSelectionPopup } from '../../src/content/selection-popup-controller';
import { loadPublicSettings, onPublicSettingsChanged } from '../../src/storage/settings-store';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  cssInjectionMode: 'ui',
  async main(ctx) {
    // Content script chỉ đọc phần settings public (không chứa API key).
    let settings = await loadPublicSettings();
    onPublicSettingsChanged((next) => {
      settings = next;
    });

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
        return startSelectionPopup(container, shadowHost, () => settings);
      },
      onRemove(stop) {
        stop?.();
      },
    });
    ui.mount();
  },
});
