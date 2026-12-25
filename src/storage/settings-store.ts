import { browser } from 'wxt/browser';

export type ProviderId = 'google-free' | 'openai-compatible';

export interface OpenAiCompatibleSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface Settings {
  providerId: ProviderId;
  openAiCompatible: OpenAiCompatibleSettings;
  targetLang: string;
  /** Số từ mới tối đa đưa vào ôn mỗi ngày; 0 là tạm ngừng học từ mới. */
  newWordsPerDay: number;
  /** Từ đã quen được ôn bằng cách điền vào câu thay vì xem từ đoán nghĩa. */
  clozeReview: boolean;
  /** Vùng chọn dài hơn ngưỡng này chỉ được dịch, không lưu thành từ. */
  maxSelectionLength: number;
  /** Tô các từ đã lưu khi gặp lại trên trang web. */
  highlightSavedWords: boolean;
  /** Hostname không hiện icon và không tô từ; khớp cả subdomain. */
  excludedDomains: string[];
}

/** Phần settings an toàn để gửi cho content script (không có API key). */
export interface PublicSettings {
  maxSelectionLength: number;
  highlightSavedWords: boolean;
  excludedDomains: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  providerId: 'google-free',
  openAiCompatible: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
  targetLang: 'vi',
  newWordsPerDay: 10,
  clozeReview: true,
  maxSelectionLength: 60,
  highlightSavedWords: false,
  excludedDomains: [],
};

const SETTINGS_KEY = 'settings';
const PUBLIC_SETTINGS_KEY = 'publicSettings';

export async function loadSettings(): Promise<Settings> {
  const stored = await browser.storage.local.get(SETTINGS_KEY);
  const saved = (stored[SETTINGS_KEY] ?? {}) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    openAiCompatible: { ...DEFAULT_SETTINGS.openAiCompatible, ...saved.openAiCompatible },
  };
}

/**
 * Lưu settings đầy đủ và bản public tách riêng.
 * Content script chỉ đọc key `publicSettings`, nên không bao giờ chạm tới API key.
 */
export async function saveSettings(settings: Settings): Promise<void> {
  const publicSettings: PublicSettings = {
    maxSelectionLength: settings.maxSelectionLength,
    highlightSavedWords: settings.highlightSavedWords,
    excludedDomains: settings.excludedDomains,
  };
  await browser.storage.local.set({
    [SETTINGS_KEY]: settings,
    [PUBLIC_SETTINGS_KEY]: publicSettings,
  });
}

export async function loadPublicSettings(): Promise<PublicSettings> {
  const stored = await browser.storage.local.get(PUBLIC_SETTINGS_KEY);
  const saved = (stored[PUBLIC_SETTINGS_KEY] ?? {}) as Partial<PublicSettings>;
  return {
    maxSelectionLength: saved.maxSelectionLength ?? DEFAULT_SETTINGS.maxSelectionLength,
    highlightSavedWords: saved.highlightSavedWords ?? DEFAULT_SETTINGS.highlightSavedWords,
    excludedDomains: saved.excludedDomains ?? DEFAULT_SETTINGS.excludedDomains,
  };
}

export function onPublicSettingsChanged(listener: (settings: PublicSettings) => void): void {
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[PUBLIC_SETTINGS_KEY]) {
      void loadPublicSettings().then(listener);
    }
  });
}

/** true nếu hostname trùng hoặc là subdomain của một domain bị loại trừ. */
export function isHostExcluded(hostname: string, excludedDomains: string[]): boolean {
  const host = hostname.toLowerCase();
  return excludedDomains.some((domain) => {
    const d = domain.trim().toLowerCase();
    return d !== '' && (host === d || host.endsWith(`.${d}`));
  });
}
