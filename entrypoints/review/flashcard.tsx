import { useState } from 'preact/hooks';
import { chooseCardFace } from '../../src/srs/card-face';
import { splitSentenceByWord } from '../../src/srs/highlight-word-in-sentence';
import type { WordContext } from '../../src/shared/translation-types';
import type { WordEntry } from '../../src/storage/vocabulary-database';
import { safeHref } from '../../src/ui/safe-href';
import { speechLangForWord } from '../../src/shared/pronunciation';
import { MeaningEditForm } from '../../src/ui/meaning-edit-form';
import { SpeakerButton } from '../../src/ui/speaker-button';
import { useSentenceTranslation } from './use-sentence-translation';

interface Props {
  word: WordEntry;
  revealed: boolean;
  /** Cho phép kiểu điền từ với những từ đã quen. */
  clozeEnabled: boolean;
  /** Gọi khi câu ngữ cảnh vừa được dịch và lưu, để trang cập nhật dữ liệu đang giữ. */
  onSentenceTranslated(context: WordContext, text: string): void;
  onEditMeaning(meaning: string): void;
  onDelete(): void;
}

/** Che cả độ dài từ: ô trống luôn rộng như nhau. */
const ClozeBlank = () => <span class="cloze-blank" role="img" aria-label="chỗ trống" />;

/**
 * Thẻ thường: mặt trước là từ và câu ngữ cảnh, mặt sau là nghĩa và chi tiết.
 * Thẻ điền từ: mặt trước là câu đã che từ kèm nghĩa làm gợi ý; mặt sau giống thẻ thường.
 */
export function Flashcard({ word, revealed, clozeEnabled, onSentenceTranslated, onEditMeaning, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const { context, cloze } = chooseCardFace(word, clozeEnabled);
  const t = word.translation;
  const meta = [t?.phonetic && `/${t.phonetic.replace(/^\/|\/$/g, '')}/`, t?.partOfSpeech].filter(Boolean).join(' · ');
  const sentence = useSentenceTranslation(word.id, context, revealed, (text) => context && onSentenceTranslated(context, text));

  if (cloze && !revealed) {
    return (
      <div class="flashcard">
        <div class="flashcard-label flashcard-cloze-title">Từ nào còn thiếu?</div>
        <div class="flashcard-cloze">{cloze.map((part, i) => (part.highlight ? <ClozeBlank key={i} /> : <span key={i}>{part.text}</span>))}</div>
        <div class="flashcard-cloze-hint">
          <span class="muted">Nghĩa:</span> {t?.translation}
        </div>
      </div>
    );
  }

  return (
    <div class="flashcard">
      <div class="flashcard-word">
        {word.text} <SpeakerButton text={word.text} lang={speechLangForWord(word)} />
      </div>
      {context?.sentence && (
        <div class="flashcard-sentence">
          {splitSentenceByWord(context.sentence, word.text).map((part, i) =>
            part.highlight ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>,
          )}
        </div>
      )}

      {revealed && (
        <div class="flashcard-back">
          <div class="flashcard-answer">
            {meta && <div class="muted">{meta}</div>}
            {editing ? (
              <MeaningEditForm
                initial={t?.translation ?? ''}
                onSubmit={(meaning) => {
                  onEditMeaning(meaning);
                  setEditing(false);
                }}
                onCancel={() => setEditing(false)}
              />
            ) : (
              <div class="flashcard-meaning">{t?.translation ?? <span class="muted">Chưa có nghĩa</span>}</div>
            )}
            {t?.contextualMeaning && <div>Trong câu này: {t.contextualMeaning}</div>}
            {context?.sentence && (
              <div class="flashcard-sentence-translation">
                {context.sentenceTranslation ? (
                  <span>{context.sentenceTranslation}</span>
                ) : sentence.state.status === 'error' ? (
                  <span class="row">
                    <span class="muted">{sentence.state.message}</span>
                    <button class="btn btn-small" type="button" onClick={sentence.retry}>
                      Dịch câu
                    </button>
                  </span>
                ) : (
                  <span class="muted">Đang dịch câu…</span>
                )}
              </div>
            )}
          </div>
          {t?.definitions?.length ? (
            <>
              <div class="flashcard-label">Các nghĩa</div>
              <ul>{t.definitions.map((d) => <li key={d}>{d}</li>)}</ul>
            </>
          ) : null}
          {t?.examples?.length ? (
            <>
              <div class="flashcard-label">Ví dụ</div>
              <ul>{t.examples.map((e) => <li key={e}>{e}</li>)}</ul>
            </>
          ) : null}
          <div class="flashcard-tools">
            {context && (
              <span class="muted flashcard-source">
                Nguồn:{' '}
                <a href={safeHref(context.url)} target="_blank" rel="noreferrer">
                  {context.title || context.url}
                </a>
              </span>
            )}
            <div class="flashcard-actions">
              {!editing && (
                <button class="btn btn-small" type="button" onClick={() => setEditing(true)}>
                  {t ? 'Sửa nghĩa' : 'Thêm nghĩa'}
                </button>
              )}
              <button class="btn btn-small btn-danger" type="button" onClick={onDelete}>
                Xóa từ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
