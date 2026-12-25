import { useEffect, useRef, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { isErrorPayload } from '../../src/messaging/message-types';
import { sendMessage } from '../../src/messaging/send-message';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type ProviderId, type Settings } from '../../src/storage/settings-store';
import { OPENAI_COMPATIBLE_PRESETS, TARGET_LANGUAGES } from '../../src/ui/provider-presets';
import { toHostPermissionPattern } from '../../src/ui/host-permission-pattern';
import { MAX_TRANSLATE_ONLY_LENGTH } from '../../src/content/selection-reader';
import { DataTransferPanel } from './data-transfer-panel';
import { ProviderFields } from './provider-fields';
import { ShortcutHint } from './shortcut-hint';

type Notice = { kind: 'success' | 'error'; text: string } | null;

function parseDomains(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter(Boolean);
}

const MAX_NEW_WORDS_PER_DAY = 999;

function clampNewWords(value: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), MAX_NEW_WORDS_PER_DAY) : DEFAULT_SETTINGS.newWordsPerDay;
}

export function OptionsApp() {
  const [draft, setDraft] = useState<Settings | null>(null);
  const [saved, setSaved] = useState<Settings | null>(null);
  const [domainsText, setDomainsText] = useState('');
  const [notice, setNotice] = useState<Notice>(null);
  const [testing, setTesting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    void loadSettings().then((s) => {
      setDraft(s);
      setSaved(s);
      setDomainsText(s.excludedDomains.join('\n'));
    });
  }, []);

  if (!draft) return <main class="options">Đang tải…</main>;

  const dirty = JSON.stringify({ ...draft, excludedDomains: parseDomains(domainsText) }) !== JSON.stringify(saved);

  const update = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch });

  /** Lưu bản nháp; false nếu cấu hình không hợp lệ hoặc bị từ chối quyền (đã hiện thông báo). */
  async function persistDraft(): Promise<boolean> {
    if (!draft) return false;
    setNotice(null);

    if (draft.providerId === 'openai-compatible') {
      const pattern = toHostPermissionPattern(draft.openAiCompatible.baseUrl);
      if (!pattern) {
        setNotice({ kind: 'error', text: 'Base URL không hợp lệ (cần bắt đầu bằng http:// hoặc https://).' });
        return false;
      }
      // Gọi ngay trong handler của thao tác người dùng, trước mọi await khác, để Chrome cho phép hỏi quyền.
      const granted = await browser.permissions.request({ origins: [pattern] });
      if (!granted) {
        setNotice({ kind: 'error', text: `Cần cấp quyền truy cập ${pattern} để gọi provider này.` });
        return false;
      }
    }

    const maxLen = Number.isFinite(draft.maxSelectionLength) ? Math.min(Math.max(draft.maxSelectionLength, 1), MAX_TRANSLATE_ONLY_LENGTH) : 60;
    const next: Settings = { ...draft, newWordsPerDay: clampNewWords(draft.newWordsPerDay), maxSelectionLength: maxLen, excludedDomains: parseDomains(domainsText) };
    await saveSettings(next);
    setDraft(next);
    setSaved(next);
    // Giới hạn từ mới có thể đã đổi nên số trên badge cũng đổi.
    void sendMessage({ type: 'refresh-badge' });
    setDomainsText(next.excludedDomains.join('\n'));
    return true;
  }

  async function handleSave(event: Event) {
    event.preventDefault();
    if (await persistDraft()) setNotice({ kind: 'success', text: 'Đã lưu cài đặt.' });
  }

  /** Lưu trước rồi mới thử, để kết quả luôn đúng với những gì đang hiện trên form. */
  async function handleTest() {
    if (!formRef.current?.reportValidity() || !(await persistDraft())) return;
    setTesting(true);
    const res = await sendMessage({
      type: 'translate',
      text: 'serendipity',
      contextSentence: 'Finding that book was pure serendipity.',
      skipCache: true,
    });
    setTesting(false);
    setNotice(
      isErrorPayload(res)
        ? { kind: 'error', text: `Đã lưu, nhưng thử dịch bị lỗi. ${res.error.message}` }
        : { kind: 'success', text: `Đã lưu và dịch được: serendipity → ${res.result.translation}` },
    );
  }

  return (
    <main class="options">
      <header>
        <h1>Cài đặt save2study</h1>
        <p class="muted">Bôi đen một từ trên trang web, bấm icon để dịch và lưu kèm ngữ cảnh.</p>
      </header>

      <form ref={formRef} onSubmit={handleSave}>
        <section class="panel">
          <h2>Provider dịch</h2>
          <div class="field">
            <label for="provider">Dịch bằng</label>
            <select
              id="provider"
              value={draft.providerId}
              onChange={(e) => update({ providerId: (e.currentTarget as HTMLSelectElement).value as ProviderId })}
            >
              <option value="google-free">Google Translate (miễn phí, không cần key)</option>
              <option value="openai-compatible">AI theo chuẩn OpenAI (OpenAI, OpenRouter, Ollama…)</option>
            </select>
          </div>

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

          {draft.providerId === 'google-free' ? (
            <p class="muted">
              Đây là endpoint không chính thức của Google nên có thể bị giới hạn hoặc ngừng hoạt động bất kỳ lúc nào, và không
              giải nghĩa theo ngữ cảnh.
            </p>
          ) : (
            <ProviderFields
              value={draft.openAiCompatible}
              presets={OPENAI_COMPATIBLE_PRESETS}
              onChange={(openAiCompatible) => update({ openAiCompatible })}
            />
          )}
        </section>

        <section class="panel">
          <h2>Ôn tập</h2>
          <div class="field">
            <label for="new-per-day">Số từ mới mỗi ngày</label>
            <input
              id="new-per-day"
              class="input-short"
              type="number"
              required
              min={0}
              max={MAX_NEW_WORDS_PER_DAY}
              value={Number.isNaN(draft.newWordsPerDay) ? '' : draft.newWordsPerDay}
              onInput={(e) => update({ newWordsPerDay: (e.currentTarget as HTMLInputElement).valueAsNumber })}
            />
            <span class="muted">Từ lưu trước được học trước; từ đang ôn lại không bị giới hạn. Đặt 0 để tạm ngừng học từ mới.</span>
          </div>
          <div class="field">
            <label class="check">
              <input type="checkbox" id="cloze-review" checked={draft.clozeReview} onChange={(e) => update({ clozeReview: e.currentTarget.checked })} />
              Ôn từ đã quen bằng cách điền vào câu
            </label>
            <span class="muted">Sau vài lần ôn, thẻ che từ trong câu bạn từng đọc và chỉ hiện nghĩa, để bạn tự nhớ ra từ.</span>
          </div>
        </section>

        <section class="panel">
          <h2>Trên trang web</h2>
          <ShortcutHint />
          <div class="field">
            <label for="max-len">Độ dài tối đa để lưu thành từ (ký tự)</label>
            <input
              id="max-len"
              class="input-short"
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
            <label class="check">
              <input
                type="checkbox"
                id="highlight-words"
                checked={draft.highlightSavedWords}
                onChange={(e) => update({ highlightSavedWords: e.currentTarget.checked })}
              />
              Tô từ đã lưu khi gặp lại trên trang web
            </label>
            <span class="muted">
              Rê chuột vào từ được tô để xem nghĩa. Chỉ tô đúng dạng đã lưu (lưu "run" thì không tô "running"). Trang web bạn mở có thể
              nhận ra những từ đang được tô.
            </span>
          </div>
          <div class="field">
            <label for="excluded">Không hiện icon và không tô từ trên các domain</label>
            <textarea
              id="excluded"
              placeholder={'mail.google.com\nvietcombank.com.vn'}
              value={domainsText}
              onInput={(e) => setDomainsText((e.currentTarget as HTMLTextAreaElement).value)}
            />
            <span class="muted">Mỗi dòng một domain, áp dụng cho cả subdomain. Nên thêm trang ngân hàng và email. Menu chuột phải và phím tắt vẫn dùng được.</span>
          </div>
        </section>

        <div class="save-bar">
          <div role="status">{notice && !dirty && <p class={`notice notice-${notice.kind}`}>{notice.text}</p>}</div>
          <div class="row">
            <button class="btn btn-primary" type="submit">
              Lưu cài đặt
            </button>
            <button class="btn" type="button" disabled={testing} onClick={() => void handleTest()}>
              {testing ? 'Đang thử…' : 'Lưu và thử dịch'}
            </button>
            {dirty && <span class="muted">Có thay đổi chưa lưu</span>}
          </div>
        </div>
      </form>

      <DataTransferPanel />
    </main>
  );
}
