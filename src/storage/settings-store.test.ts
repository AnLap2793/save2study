import { beforeEach, describe, expect, it } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { DEFAULT_SETTINGS, isHostExcluded, loadPublicSettings, loadSettings, saveSettings } from './settings-store';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('settings persistence', () => {
  it('returns defaults when nothing is stored', async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips settings and merges nested defaults', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, providerId: 'openai-compatible', targetLang: 'ja' });
    await browser.storage.local.set({ settings: { providerId: 'openai-compatible', openAiCompatible: { model: 'x' } } });
    const loaded = await loadSettings();
    expect(loaded.providerId).toBe('openai-compatible');
    expect(loaded.openAiCompatible).toEqual({ ...DEFAULT_SETTINGS.openAiCompatible, model: 'x' });
  });

  it('writes a public copy that never contains the API key', async () => {
    await saveSettings({
      ...DEFAULT_SETTINGS,
      openAiCompatible: { ...DEFAULT_SETTINGS.openAiCompatible, apiKey: 'secret-value' },
      excludedDomains: ['bank.com'],
    });
    const stored = await browser.storage.local.get('publicSettings');
    expect(JSON.stringify(stored)).not.toContain('secret-value');
    expect(await loadPublicSettings()).toEqual({ maxSelectionLength: 60, highlightSavedWords: false, excludedDomains: ['bank.com'] });
  });
});

describe('isHostExcluded', () => {
  it('matches the exact host and its subdomains only', () => {
    const list = ['bank.com', ' Mail.Google.com '];
    expect(isHostExcluded('bank.com', list)).toBe(true);
    expect(isHostExcluded('ib.bank.com', list)).toBe(true);
    expect(isHostExcluded('mail.google.com', list)).toBe(true);
    expect(isHostExcluded('notbank.com', list)).toBe(false);
    expect(isHostExcluded('google.com', list)).toBe(false);
  });

  it('ignores blank entries', () => {
    expect(isHostExcluded('example.com', ['', '  '])).toBe(false);
  });
});
