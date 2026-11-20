/** Dữ liệu vào cho mọi provider dịch. */
export interface TranslateInput {
  text: string;
  /** Câu chứa từ được bôi đen; provider AI dùng để giải nghĩa theo ngữ cảnh. */
  contextSentence?: string;
  /** undefined = để provider tự phát hiện. */
  sourceLang?: string;
  targetLang: string;
}

/** Kết quả dịch chuẩn hóa, provider nào cũng phải trả về đúng dạng này. */
export interface TranslationResult {
  /** Nghĩa ngắn gọn nhất. */
  translation: string;
  detectedSourceLang?: string;
  /** Phiên âm (IPA với provider AI, phiên âm Latin với Google). */
  phonetic?: string;
  partOfSpeech?: string;
  definitions?: string[];
  examples?: string[];
  /** Nghĩa của từ trong đúng câu ngữ cảnh (chỉ provider AI). */
  contextualMeaning?: string;
  /**
   * Bản dịch cả câu ngữ cảnh (chỉ provider AI, trả về trong cùng lần gọi).
   * Khi lưu, trường này được chuyển sang `WordContext` vì nó thuộc về câu, không thuộc về từ.
   */
  sentenceTranslation?: string;
  providerId: string;
}

/** Một lần gặp từ trên web. */
export interface WordContext {
  sentence: string;
  url: string;
  title: string;
  savedAt: number;
  /** Bản dịch của `sentence`; thiếu nếu chưa dịch. */
  sentenceTranslation?: string;
}
