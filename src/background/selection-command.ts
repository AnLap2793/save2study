import { browser, type Browser } from 'wxt/browser';
import type { ActivateSelectionResponse, TabMessage } from '../messaging/message-types';
import { collapseWhitespace } from '../shared/normalize-text';
import { putLookupRequest, type LookupRequest } from '../storage/lookup-request';

export const SELECTION_MENU_ID = 'translate-selection';
/** Trùng tên lệnh khai báo trong manifest (wxt.config.ts). */
export const SELECTION_COMMAND = 'translate-selection';

const LOOKUP_WINDOW_KEY = 'lookupWindowId';
const LOOKUP_WINDOW_SIZE = { width: 400, height: 520 };

/** Gọi khi cài hoặc cập nhật extension; Chrome tự giữ menu giữa các lần service worker thức dậy. */
export async function createSelectionMenu(): Promise<void> {
  await browser.contextMenus.removeAll();
  browser.contextMenus.create({ id: SELECTION_MENU_ID, title: 'Dịch "%s" bằng save2study', contexts: ['selection'] });
}

/** Nhờ content script dịch vùng chọn ngay trên trang; undefined nếu không khung nào trả lời. */
async function activateInTab(tabId: number, frameId?: number): Promise<ActivateSelectionResponse | undefined> {
  const message: TabMessage = { type: 'activate-selection', focusedFrameOnly: frameId === undefined };
  try {
    return (await browser.tabs.sendMessage(tabId, message, frameId === undefined ? {} : { frameId })) as ActivateSelectionResponse | undefined;
  } catch {
    return undefined;
  }
}

/** Mở cửa sổ tra từ, hoặc dùng lại cửa sổ đang mở. */
async function openLookupWindow(request: Omit<LookupRequest, 'requestedAt'>): Promise<void> {
  await putLookupRequest(request);
  const { [LOOKUP_WINDOW_KEY]: openId } = await browser.storage.session.get(LOOKUP_WINDOW_KEY);
  if (typeof openId === 'number') {
    try {
      await browser.windows.update(openId, { focused: true });
      return;
    } catch {
      // Cửa sổ cũ đã đóng: mở cái mới.
    }
  }
  const created = await browser.windows.create({ url: browser.runtime.getURL('/lookup.html'), type: 'popup', ...LOOKUP_WINDOW_SIZE });
  await browser.storage.session.set({ [LOOKUP_WINDOW_KEY]: created?.id });
}

export async function handleSelectionMenuClick(info: Browser.contextMenus.OnClickData, tab?: Browser.tabs.Tab): Promise<void> {
  if (info.menuItemId !== SELECTION_MENU_ID) return;
  // Tab có id âm là trang không thuộc tab nào (vd. panel của extension khác).
  if (tab?.id !== undefined && tab.id >= 0 && (await activateInTab(tab.id, info.frameId ?? 0))?.handled) return;
  await openLookupWindow({
    text: collapseWhitespace(info.selectionText ?? ''),
    url: tab?.url ?? info.pageUrl ?? '',
    title: tab?.title ?? '',
  });
}

export async function handleSelectionCommand(command: string, tab?: Browser.tabs.Tab): Promise<void> {
  if (command !== SELECTION_COMMAND || tab?.id === undefined) return;
  const response = await activateInTab(tab.id);
  // Trang đọc được nhưng chưa bôi đen gì thì không làm phiền.
  if (response?.handled || response?.text === '') return;
  await openLookupWindow({ text: response?.text ?? '', url: tab.url ?? '', title: tab.title ?? '' });
}
