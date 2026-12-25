import { beforeEach, describe, expect, it, vi } from 'vitest';
import { browser, type Browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { ActivateSelectionResponse } from '../messaging/message-types';
import { getLookupRequest } from '../storage/lookup-request';
import { handleSelectionCommand, handleSelectionMenuClick, SELECTION_COMMAND, SELECTION_MENU_ID } from './selection-command';

const sendToTab = vi.fn<(...args: unknown[]) => Promise<ActivateSelectionResponse | undefined>>();
const createWindow = vi.fn(async () => ({ id: 7 }));
const updateWindow = vi.fn<(id: number) => Promise<object>>(async () => ({}));

const tab = { id: 3, url: 'https://example.com/a', title: 'Trang A' } as Browser.tabs.Tab;
const click = (patch: object = {}) =>
  ({ menuItemId: SELECTION_MENU_ID, selectionText: ' look\n up ', frameId: 5, pageUrl: 'https://page.com/', ...patch }) as unknown as Browser.contextMenus.OnClickData;

beforeEach(() => {
  fakeBrowser.reset();
  vi.clearAllMocks();
  browser.tabs.sendMessage = sendToTab as unknown as typeof browser.tabs.sendMessage;
  browser.windows.create = createWindow as unknown as typeof browser.windows.create;
  browser.windows.update = updateWindow as unknown as typeof browser.windows.update;
});

describe('handleSelectionMenuClick', () => {
  it('lets the clicked frame show the card and opens nothing else', async () => {
    sendToTab.mockResolvedValue({ handled: true });
    await handleSelectionMenuClick(click(), tab);
    expect(sendToTab).toHaveBeenCalledWith(3, { type: 'activate-selection', focusedFrameOnly: false }, { frameId: 5 });
    expect(createWindow).not.toHaveBeenCalled();
  });

  it.each([
    ['no content script answers', () => sendToTab.mockRejectedValue(new Error('Receiving end does not exist'))],
    ['the selection is in an input', () => sendToTab.mockResolvedValue({ handled: false, text: '' })],
  ])('opens the lookup window with the clicked text when %s', async (_name, arrange) => {
    arrange();
    await handleSelectionMenuClick(click(), tab);
    expect(createWindow).toHaveBeenCalledOnce();
    expect(await getLookupRequest()).toMatchObject({ text: 'look up', url: tab.url, title: tab.title });
  });

  it('falls back to the page address when the tab hides its own', async () => {
    sendToTab.mockResolvedValue(undefined);
    await handleSelectionMenuClick(click(), { id: 3 } as Browser.tabs.Tab);
    expect(await getLookupRequest()).toMatchObject({ url: 'https://page.com/', title: '' });
  });

  it('reuses the open lookup window, and opens a new one after it is closed', async () => {
    sendToTab.mockResolvedValue(undefined);
    await handleSelectionMenuClick(click(), tab);
    await handleSelectionMenuClick(click({ selectionText: 'again' }), tab);
    expect(createWindow).toHaveBeenCalledTimes(1);
    expect(updateWindow).toHaveBeenCalledWith(7, { focused: true });
    updateWindow.mockRejectedValueOnce(new Error('No window with id'));
    await handleSelectionMenuClick(click(), tab);
    expect(createWindow).toHaveBeenCalledTimes(2);
  });

  it('ignores menu items it did not create', async () => {
    await handleSelectionMenuClick(click({ menuItemId: 'other' }), tab);
    expect(sendToTab).not.toHaveBeenCalled();
  });
});

describe('handleSelectionCommand', () => {
  it('asks every frame but only the focused one may answer', async () => {
    sendToTab.mockResolvedValue({ handled: true });
    await handleSelectionCommand(SELECTION_COMMAND, tab);
    expect(sendToTab).toHaveBeenCalledWith(3, { type: 'activate-selection', focusedFrameOnly: true }, {});
  });

  it('does nothing when the page has no selection', async () => {
    sendToTab.mockResolvedValue({ handled: false, text: '' });
    await handleSelectionCommand(SELECTION_COMMAND, tab);
    expect(createWindow).not.toHaveBeenCalled();
  });

  it.each([
    ['text the page cannot handle', { handled: false, text: 'quá dài' }, 'quá dài'],
    ['no answer, so only instructions can be shown', undefined, ''],
  ])('opens the lookup window for %s', async (_name, response, text) => {
    sendToTab.mockResolvedValue(response);
    await handleSelectionCommand(SELECTION_COMMAND, tab);
    expect(createWindow).toHaveBeenCalledOnce();
    expect((await getLookupRequest())?.text).toBe(text);
  });
});
