import type { OpenAiCompatibleSettings } from '../../src/storage/settings-store';
import type { ProviderPreset } from '../../src/ui/provider-presets';

interface Props {
  value: OpenAiCompatibleSettings;
  presets: ProviderPreset[];
  onChange(value: OpenAiCompatibleSettings): void;
}

/** Các trường cấu hình endpoint OpenAI-compatible, kèm gợi ý điền nhanh. */
export function ProviderFields({ value, presets, onChange }: Props) {
  const set = (patch: Partial<OpenAiCompatibleSettings>) => onChange({ ...value, ...patch });

  return (
    <>
      <div class="field">
        <label for="preset">Dịch vụ AI</label>
        <select
          id="preset"
          value={presets.find((p) => p.baseUrl === value.baseUrl.trim())?.label ?? ''}
          onChange={(e) => {
            const preset = presets.find((p) => p.label === (e.currentTarget as HTMLSelectElement).value);
            if (preset) set({ baseUrl: preset.baseUrl, model: preset.model });
          }}
        >
          <option value="">Khác (tự điền base URL và model)</option>
          {presets.map((p) => (
            <option key={p.label} value={p.label}>
              {p.label}
              {p.needsKey ? '' : ' (không cần key)'}
            </option>
          ))}
        </select>
      </div>
      <div class="field">
        <label for="base-url">Base URL</label>
        <input
          id="base-url"
          type="url"
          required
          placeholder="https://api.openai.com/v1"
          value={value.baseUrl}
          onInput={(e) => set({ baseUrl: (e.currentTarget as HTMLInputElement).value })}
        />
        <span class="muted">
          {/localhost:11434|127\.0\.0\.1:11434/.test(value.baseUrl)
            ? 'Ollama cần biến môi trường OLLAMA_ORIGINS=chrome-extension://* rồi khởi động lại Ollama.'
            : "Địa chỉ gốc của API, không gồm phần /chat/completions."}
        </span>
      </div>
      <div class="field">
        <label for="model">Model</label>
        <input
          id="model"
          required
          value={value.model}
          onInput={(e) => set({ model: (e.currentTarget as HTMLInputElement).value })}
        />
      </div>
      <div class="field">
        <label for="api-key">API key</label>
        <input
          id="api-key"
          type="password"
          autoComplete="off"
          placeholder="Để trống nếu endpoint không cần key"
          value={value.apiKey}
          onInput={(e) => set({ apiKey: (e.currentTarget as HTMLInputElement).value })}
        />
        <span class="muted">
          Key chỉ lưu trên máy này và chỉ gửi tới base URL ở trên. Key không được mã hóa, nên hãy dùng key có giới hạn chi tiêu.
        </span>
      </div>
    </>
  );
}
