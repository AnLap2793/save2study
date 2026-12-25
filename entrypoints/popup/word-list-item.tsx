import { useState } from 'preact/hooks';
import { formatDueLabel, isNewCard } from '../../src/srs/review-scheduler';
import { splitSentenceByWord } from '../../src/srs/highlight-word-in-sentence';
import type { WordEntry } from '../../src/storage/vocabulary-database';
import { safeHref } from '../../src/ui/safe-href';
import { speechLangForWord } from '../../src/shared/pronunciation';
import { MeaningEditForm } from '../../src/ui/meaning-edit-form';
import { SpeakerButton } from '../../src/ui/speaker-button';

interface Props {
  word: WordEntry;
  now: number;
  onDelete(): void;
  onEditMeaning(meaning: string): void;
}

export function WordListItem({ word, now, onDelete, onEditMeaning }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const t = word.translation;
  const detailId = `word-detail-${word.id}`;

  // Từ mới chờ tới lượt theo giới hạn mỗi ngày, nên không gọi là "Đến hạn".
  const isNew = isNewCard(word.srs);

  return (
    <li class="word-item">
      <div class="word-row">
        <button class="word-toggle" type="button" aria-expanded={expanded} aria-controls={detailId} onClick={() => setExpanded(!expanded)}>
          <svg class="word-chevron" viewBox="0 0 16 16" aria-hidden="true">
            <path d="m6 4 4 4-4 4" />
          </svg>
          <span class="word-main">
            <span class="word-text">{word.text}</span>
            {t?.partOfSpeech && <span class="muted"> {t.partOfSpeech}</span>}
            <span class="word-meaning">{t?.translation ?? <span class="muted">Chưa có nghĩa</span>}</span>
          </span>
          <span class="word-due" data-due={!isNew && word.srs.due <= now} title="Lần ôn kế tiếp">
            {isNew ? 'Từ mới' : formatDueLabel(word.srs.due, now)}
          </span>
        </button>
        <SpeakerButton text={word.text} lang={speechLangForWord(word)} />
      </div>

      {expanded && (
        <div class="word-detail" id={detailId}>
          {t?.phonetic && <div class="muted">/{t.phonetic.replace(/^\/|\/$/g, '')}/</div>}
          {t?.definitions?.length ? (
            <>
              <h2>Các nghĩa</h2>
              <ul>
                {t.definitions.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </>
          ) : null}
          <h2>Ngữ cảnh ({word.contexts.length})</h2>
          <ul class="context-list">
            {/* Mới nhất trước: đó là câu xuất hiện trên flashcard. */}
            {[...word.contexts].reverse().map((c) => (
              <li key={c.savedAt}>
                {c.sentence ? (
                  splitSentenceByWord(c.sentence, word.text).map((part, i) => (part.highlight ? <b key={i}>{part.text}</b> : part.text))
                ) : (
                  <span class="muted">(không có câu)</span>
                )}
                {c.sentenceTranslation && <div class="muted">{c.sentenceTranslation}</div>}
                <a href={safeHref(c.url)} target="_blank" rel="noreferrer" title={c.url}>
                  {c.title || c.url}
                </a>
              </li>
            ))}
          </ul>

          {editing ? (
            <div class="word-actions">
              <MeaningEditForm
                initial={t?.translation ?? ''}
                onSubmit={(meaning) => {
                  onEditMeaning(meaning);
                  setEditing(false);
                }}
                onCancel={() => setEditing(false)}
              />
            </div>
          ) : (
            <div class="row word-actions">
              <button class="btn btn-small" type="button" onClick={() => setEditing(true)}>
                {t ? 'Sửa nghĩa' : 'Thêm nghĩa'}
              </button>
              <button class="btn btn-small btn-danger" type="button" onClick={onDelete}>
                Xóa từ
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
