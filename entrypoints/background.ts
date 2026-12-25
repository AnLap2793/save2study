import { browser } from 'wxt/browser';
import { BADGE_ALARM_NAME, BADGE_ALARM_PERIOD_MINUTES, refreshDueBadge } from '../src/background/badge-updater';
import { handleMessage } from '../src/background/message-router';
import { createSelectionMenu, handleSelectionCommand, handleSelectionMenuClick } from '../src/background/selection-command';
import type { RequestMessage } from '../src/messaging/message-types';
import { purgeExpiredTranslations } from '../src/storage/translation-cache';
import { getVocabularyDatabase } from '../src/storage/vocabulary-database';

export default defineBackground(() => {
  const refreshBadge = () => void refreshDueBadge(getVocabularyDatabase()).catch((err) => console.warn('save2study: badge', err));

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Chỉ nhận message từ chính extension này.
    if (sender.id !== browser.runtime.id) return false;
    void handleMessage(getVocabularyDatabase(), message as RequestMessage).then(sendResponse);
    // true = giữ kênh mở để gửi phản hồi bất đồng bộ (cách tương thích mọi phiên bản Chrome).
    return true;
  });

  // Thẻ đến hạn theo thời gian: tính lại badge định kỳ và mỗi khi trình duyệt/extension khởi động.
  // Service worker chạy lại code này mỗi lần thức dậy; chỉ tạo alarm nếu chưa có để không reset lịch.
  void browser.alarms.get(BADGE_ALARM_NAME).then((existing) => {
    if (!existing) void browser.alarms.create(BADGE_ALARM_NAME, { periodInMinutes: BADGE_ALARM_PERIOD_MINUTES, delayInMinutes: 1 });
  });
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === BADGE_ALARM_NAME) refreshBadge();
  });
  const warn = (err: unknown) => console.warn('save2study: tra vùng chọn', err);
  browser.contextMenus.onClicked.addListener((info, tab) => void handleSelectionMenuClick(info, tab).catch(warn));
  browser.commands.onCommand.addListener((command, tab) => void handleSelectionCommand(command, tab).catch(warn));

  const handleStart = () => {
    refreshBadge();
    void purgeExpiredTranslations(getVocabularyDatabase()).catch((err) => console.warn('save2study: cache', err));
  };
  browser.runtime.onStartup.addListener(handleStart);
  browser.runtime.onInstalled.addListener(() => {
    handleStart();
    void createSelectionMenu().catch(warn);
  });
});
