import { useEffect, useRef } from 'preact/hooks';
import { canSpeak, speak, stopSpeaking } from '../shared/pronunciation';

interface Props {
  text: string;
  lang: string;
}

/** Nút loa cho các trang extension: lần bấm lẻ đọc thường, lần chẵn đọc chậm (như Google Dịch). */
export function SpeakerButton({ text, lang }: Props) {
  const clicks = useRef(0);
  const supported = canSpeak();

  useEffect(() => {
    if (!supported) return undefined;
    // Chrome nạp danh sách giọng bất đồng bộ; gọi sớm để lần bấm đầu đã có giọng phù hợp.
    window.speechSynthesis.getVoices();
    return () => stopSpeaking();
  }, [supported]);

  if (!supported) return null;

  return (
    <button
      class="speaker"
      type="button"
      title="Nghe phát âm (bấm lần nữa để nghe chậm)"
      aria-label={`Nghe phát âm "${text}"`}
      // Không để click lan lên phần tử cha (vd. dòng từ trong popup bấm để mở rộng).
      onClick={(e) => {
        e.stopPropagation();
        const slow = clicks.current % 2 === 1;
        clicks.current++;
        e.currentTarget.dataset.rate = slow ? 'slow' : 'normal';
        speak(text, lang, slow);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4V5z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
    </button>
  );
}
