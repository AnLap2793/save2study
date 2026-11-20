import { splitSentenceByWord } from '../../src/srs/highlight-word-in-sentence';
import type { WordEntry } from '../../src/storage/vocabulary-database';
import { safeHref } from '../../src/ui/safe-href';

interface Props {
  word: WordEntry;
  revealed: boolean;
}

/** Mặt trước: từ + câu ngữ cảnh gần nhất. Mặt sau: nghĩa và chi tiết. */
export function Flashcard({ word, revealed }: Props) {
  const context = word.contexts[word.contexts.length - 1];
  const t = word.translation;

  return (
    <div class="flashcard">
      <div class="flashcard-word">{word.text}</div>
      {context?.sentence && (
        <div class="flashcard-sentence">
          {splitSentenceByWord(context.sentence, word.text).map((part, i) =>
            part.highlight ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>,
          )}
        </div>
      )}

      {revealed && (
        <div class="flashcard-back">
          <div class="row">
            {t?.phonetic && <span class="muted">/{t.phonetic.replace(/^\/|\/$/g, '')}/</span>}
            {t?.partOfSpeech && <span class="muted">· {t.partOfSpeech}</span>}
          </div>
          <div class="flashcard-meaning">{t?.translation ?? <span class="muted">Chưa có nghĩa — sửa trong danh sách từ.</span>}</div>
          {t?.contextualMeaning && <div>Trong câu: {t.contextualMeaning}</div>}
          {t?.definitions?.length ? (
            <>
              <div class="flashcard-label">Nghĩa</div>
              <ul>{t.definitions.map((d) => <li key={d}>{d}</li>)}</ul>
            </>
          ) : null}
          {t?.examples?.length ? (
            <>
              <div class="flashcard-label">Ví dụ</div>
              <ul>{t.examples.map((e) => <li key={e}>{e}</li>)}</ul>
            </>
          ) : null}
          {context && (
            <p class="muted">
              Nguồn:{' '}
              <a href={safeHref(context.url)} target="_blank" rel="noreferrer">
                {context.title || context.url}
              </a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
