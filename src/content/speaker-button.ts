import { createSpeakerIcon, el } from './dom-helpers';
import { canSpeak, speak } from '../shared/pronunciation';

/**
 * Nút loa như Google Dịch: lần bấm lẻ đọc tốc độ thường, lần bấm chẵn đọc chậm.
 * Trả về null nếu trình duyệt không hỗ trợ đọc văn bản.
 */
export function createSpeakerButton(text: string, lang: string): HTMLButtonElement | null {
  if (!canSpeak()) return null;
  // Chrome nạp danh sách giọng bất đồng bộ; gọi sớm để lần bấm đầu đã có giọng phù hợp.
  window.speechSynthesis.getVoices();

  const button = el('button', { class: 's2s-speaker', type: 'button', 'aria-label': `Nghe phát âm "${text}"`, title: 'Nghe phát âm' });
  button.append(createSpeakerIcon());
  let clicks = 0;
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    const slow = clicks % 2 === 1;
    clicks++;
    button.dataset.rate = slow ? 'slow' : 'normal';
    button.title = slow ? 'Nghe phát âm (chậm)' : 'Nghe phát âm';
    speak(text, lang, slow);
  });
  return button;
}
