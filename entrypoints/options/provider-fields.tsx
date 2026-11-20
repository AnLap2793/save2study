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
        <label for="preset">Điền nhanh</label>
        <select
          id="preset"
          value=""
          onChange={(e) => {
            const preset = presets.find((p) => p.label === (e.currentTarget as HTMLSelectElement).value);
            if (preset) set({ baseUrl: preset.baseUrl, model: preset.model });
          }}
        >
          <option value="">— Chọn dịch vụ để điền base URL và model —</option>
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
        <span class="muted">Extension gọi {'{base URL}'}/chat/completions. Ollama cần đặt biến OLLAMA_ORIGINS=chrome-extension://* .</span>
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
          Key chỉ lưu trên máy này (chrome.storage.local) và chỉ gửi tới base URL ở trên. Extension không thể mã hóa key tuyệt
          đối an toàn — nên dùng key có giới hạn chi tiêu.
        </span>
      </div>
    </>
  );
}
