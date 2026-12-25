import { browser } from 'wxt/browser';
import type { VocabularyDatabase } from '../storage/vocabulary-database';
import { loadReviewPlan } from '../storage/review-repository';
import { loadSettings } from '../storage/settings-store';

export const BADGE_ALARM_NAME = 'refresh-due-badge';
/** Thẻ đến hạn theo thời gian, nên badge được tính lại định kỳ. */
export const BADGE_ALARM_PERIOD_MINUTES = 30;

/** "" khi không có thẻ đến hạn (ẩn badge), "999+" khi quá dài. */
export function formatBadgeText(dueCount: number): string {
  if (dueCount <= 0) return '';
  return dueCount > 999 ? '999+' : String(dueCount);
}

/** Đếm thẻ đến hạn và cập nhật badge trên icon extension. */
export async function refreshDueBadge(db: VocabularyDatabase, now = Date.now()): Promise<number> {
  const { newWordsPerDay } = await loadSettings();
  const due = (await loadReviewPlan(db, newWordsPerDay, now)).words.length;
  await browser.action.setBadgeText({ text: formatBadgeText(due) });
  await browser.action.setBadgeBackgroundColor({ color: '#2563eb' });
  await browser.action.setTitle({ title: due > 0 ? `save2study — ${due} từ đến hạn ôn` : 'save2study — từ đã lưu' });
  return due;
}
