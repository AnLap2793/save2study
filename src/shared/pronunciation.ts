/** Tốc độ đọc chậm khi bấm loa lần thứ hai, giống Google Dịch. */
export const SLOW_RATE = 0.6;

export interface VoiceLike {
  lang: string;
  name: string;
  default?: boolean;
}

/**
 * Chọn giọng cho một ngôn ngữ: khớp đủ mã (en-US) trước, rồi khớp ngôn ngữ (en);
 * trong cùng mức ưu tiên giọng "Google …" (giọng của Google Dịch trên Chrome).
 * Hàm thuần để test được.
 */
export function pickVoice<V extends VoiceLike>(voices: V[], lang: string): V | undefined {
  const wanted = lang.toLowerCase().replace('_', '-');
  const base = wanted.split('-')[0];
  const normalized = (v: V) => v.lang.toLowerCase().replace('_', '-');
  const score = (v: V) => {
    const voiceLang = normalized(v);
    const langScore = voiceLang === wanted ? 2 : voiceLang.split('-')[0] === base ? 1 : 0;
    if (langScore === 0) return 0;
    return langScore * 10 + (v.name.startsWith('Google') ? 5 : 0) + (v.default ? 1 : 0);
  };
  let best: V | undefined;
  for (const voice of voices) {
    if (score(voice) > 0 && (!best || score(voice) > score(best))) best = voice;
  }
  return best;
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/** Đọc `text` bằng giọng hợp với `lang`; ngắt câu đang đọc (nếu có) trước. */
export function speak(text: string, lang: string, slow: boolean): void {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = slow ? SLOW_RATE : 1;
  const voice = pickVoice(synth.getVoices(), lang);
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

/** Ngôn ngữ để đọc một từ đã lưu: ngôn ngữ nguồn đã biết, rồi ngôn ngữ provider phát hiện, cuối cùng là tiếng Anh. */
export function speechLangForWord(word: { sourceLang: string; translation: { detectedSourceLang?: string } | null }): string {
  if (word.sourceLang && word.sourceLang !== 'auto') return word.sourceLang;
  return word.translation?.detectedSourceLang || 'en';
}
