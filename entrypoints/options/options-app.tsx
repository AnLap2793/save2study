import { useEffect, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { isErrorPayload } from '../../src/messaging/message-types';
import { sendMessage } from '../../src/messaging/send-message';
import { loadSettings, saveSettings, type ProviderId, type Settings } from '../../src/storage/settings-store';
import { OPENAI_COMPATIBLE_PRESETS, TARGET_LANGUAGES } from '../../src/ui/provider-presets';
import { toHostPermissionPattern } from '../../src/ui/host-permission-pattern';
import { MAX_TRANSLATE_ONLY_LENGTH } from '../../src/content/selection-reader';
import { DataTransferPanel } from './data-transfer-panel';
import { ProviderFields } from './provider-fields';

type Notice = { kind: 'success' | 'error'; text: string } | null;

function parseDomains(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter(Boolean);
}

export function OptionsApp() {
  const [draft, setDraft] = useState<Settings | null>(null);
  const [domainsText, setDomainsText] = useState('');
  const [notice, setNotice] = useState<Notice>(null);
  const [testResult, setTestResult] = useState<Notice>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    void loadSettings().then((s) => {
      setDraft(s);
      setDomainsText(s.excludedDomains.join('\n'));
    });
  }, []);

  if (!draft) return <main class="page">Đang tải…</main>;

  const update = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch });

  async function handleSave(event: Event) {
    event.preventDefault();
    if (!draft) return;
    setNotice(null);

    if (draft.providerId === 'openai-compatible') {
      const pattern = toHostPermissionPattern(draft.openAiCompatible.baseUrl);
      if (!pattern) {
        setNotice({ kind: 'error', text: 'Base URL không hợp lệ (cần bắt đầu bằng http:// hoặc https://).' });
        return;
      }
      // Gọi ngay trong handler của thao tác người dùng, trước mọi await khác, để Chrome cho phép hỏi quyền.
      const granted = await browser.permissions.request({ origins: [pattern] });
      if (!granted) {
        setNotice({ kind: 'error', text: `Cần cấp quyền truy cập ${pattern} để gọi provider này.` });
        return;
      }
    }

    const maxLen = Number.isFinite(draft.maxSelectionLength) ? Math.min(Math.max(draft.maxSelectionLength, 1), MAX_TRANSLATE_ONLY_LENGTH) : 60;
    const next: Settings = { ...draft, maxSelectionLength: maxLen, excludedDomains: parseDomains(domainsText) };
    await saveSettings(next);
    setDraft(next);
    setDomainsText(next.excludedDomains.join('\n'));
    setNotice({ kind: 'success', text: 'Đã lưu cài đặt.' });
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    const res = await sendMessage({ type: 'translate', text: 'serendipity', contextSentence: 'Finding that book was pure serendipity.' });
    setTesting(false);
    setTestResult(
      isErrorPayload(res)
        ? { kind: 'error', text: res.error.message }
        : { kind: 'success', text: `serendipity → ${res.result.translation} (${res.result.providerId})` },
    );
  }

  return (
    <main class="page" style={{ maxWidth: '640px', margin: '0 auto', padding: '24px 16px' }}>
      <h1>save2study</h1>
      <p class="muted">Bôi đen một từ trên trang web, bấm icon để dịch và lưu kèm ngữ cảnh.</p>

      <form onSubmit={handleSave}>
        <section class="panel">
          <h2>Provider dịch</h2>
          <div class="field">
            <label for="provider">Provider</label>
            <select
              id="provider"
              value={draft.providerId}
              onChange={(e) => update({ providerId: (e.currentTarget as HTMLSelectElement).value as ProviderId })}
            >
              <option value="google-free">Google Translate (miễn phí, thử nghiệm)</option>
              <option value="openai-compatible">AI — OpenAI-compatible (OpenAI, OpenRouter, Ollama…)</option>
            </select>
          </div>

          {draft.providerId === 'google-free' ? (
            <p class="muted">
              Dùng endpoint không chính thức của Google, không cần key nhưng có thể bị giới hạn hoặc ngừng hoạt động bất kỳ lúc
              nào. Không có nghĩa theo ngữ cảnh.
            </p>
          ) : (
            <ProviderFields
              value={draft.openAiCompatible}
              presets={OPENAI_COMPATIBLE_PRESETS}
              onChange={(openAiCompatible) => update({ openAiCompatible })}
            />
          )}

          <div class="field">
            <label for="target-lang">Dịch sang</label>
            <select id="target-lang" value={draft.targetLang} onChange={(e) => update({ targetLang: (e.currentTarget as HTMLSelectElement).value })}>
              {TARGET_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section class="panel">
          <h2>Hiển thị icon</h2>
          <div class="field">
            <label for="max-len">Độ dài tối đa để lưu thành từ (ký tự)</label>
            <input
              id="max-len"
              type="number"
              min={1}
              max={MAX_TRANSLATE_ONLY_LENGTH}
              value={draft.maxSelectionLength}
              onInput={(e) => update({ maxSelectionLength: Number((e.currentTarget as HTMLInputElement).value) })}
            />
            <span class="muted">
              Bôi đen dài hơn mức này (tối đa {MAX_TRANSLATE_ONLY_LENGTH} ký tự) thì chỉ hiện bản dịch, không lưu vào danh sách từ.
            </span>
          </div>
          <div class="field">
            <label for="excluded">Không hiện icon trên các domain (mỗi dòng một domain, gồm cả subdomain)</label>
            <textarea
              id="excluded"
              placeholder={'mail.google.com\nvietcombank.com.vn'}
              value={domainsText}
              onInput={(e) => setDomainsText((e.currentTarget as HTMLTextAreaElement).value)}
            />
          </div>
        </section>

        <div class="row">
          <button class="btn btn-primary" type="submit">
            Lưu cài đặt
          </button>
          <button class="btn" type="button" disabled={testing} onClick={() => void handleTest()}>
            {testing ? 'Đang thử…' : 'Thử dịch (dùng cài đặt đã lưu)'}
          </button>
        </div>
        {notice && <p class={`notice notice-${notice.kind}`}>{notice.text}</p>}
        {testResult && <p class={`notice notice-${testResult.kind}`}>{testResult.text}</p>}
      </form>

      <div style={{ marginTop: '24px' }}>
        <DataTransferPanel />
      </div>
    </main>
  );
}
