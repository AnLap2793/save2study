import { useEffect, useRef, useState } from 'preact/hooks';

interface Props {
  initial: string;
  onSubmit(meaning: string): void;
  onCancel(): void;
}

/** Form sửa nghĩa dùng chung cho popup và trang ôn tập. Để trống thì coi như hủy. */
export function MeaningEditForm({ initial, onSubmit, onCancel }: Props) {
  const [draft, setDraft] = useState(initial);
  const input = useRef<HTMLInputElement>(null);

  // Vừa bấm "Sửa nghĩa" thì gõ được ngay.
  useEffect(() => input.current?.focus(), []);

  function handleSubmit(event: Event) {
    event.preventDefault();
    const meaning = draft.trim();
    if (meaning) onSubmit(meaning);
    else onCancel();
  }

  return (
    <form class="row" onSubmit={handleSubmit}>
      <input
        ref={input}
        aria-label="Nghĩa mới"
        value={draft}
        onInput={(e) => setDraft((e.currentTarget as HTMLInputElement).value)}
        style={{ flex: 1 }}
      />
      <button class="btn btn-small btn-primary" type="submit">
        Lưu
      </button>
      <button class="btn btn-small" type="button" onClick={onCancel}>
        Hủy
      </button>
    </form>
  );
}
