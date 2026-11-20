import { useState } from 'preact/hooks';
import type { WordEntry } from '../../src/storage/vocabulary-database';
import { safeHref } from '../../src/ui/safe-href';
import { speechLangForWord } from '../../src/shared/pronunciation';
import { SpeakerButton } from '../../src/ui/speaker-button';

interface Props {
  word: WordEntry;
  onDelete(): void;
  onEditMeaning(meaning: string): void;
}

export function WordListItem({ word, onDelete, onEditMeaning }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [meaningDraft, setMeaningDraft] = useState('');
  const t = word.translation;

  function startEdit() {
    setMeaningDraft(t?.translation ?? '');
    setEditing(true);
  }

  function submitEdit(event: Event) {
    event.preventDefault();
    const meaning = meaningDraft.trim();
    if (meaning) onEditMeaning(meaning);
    setEditing(false);
  }

  return (
    <li class="word-item">
      <div
        class="word-head"
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        onKeyDown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setExpanded(!expanded))}
      >
        <span class="word-text">{word.text}</span>
        <SpeakerButton text={word.text} lang={speechLangForWord(word)} />
        {t?.phonetic && <span class="muted">/{t.phonetic.replace(/^\/|\/$/g, '')}/</span>}
        {t?.partOfSpeech && <span class="muted">· {t.partOfSpeech}</span>}
      </div>
      <div class="word-meaning">{t?.translation ?? <span class="muted">Chưa có nghĩa</span>}</div>

      {expanded && (
        <div class="word-detail">
          {t?.definitions?.length ? (
            <ul class="context-list">
              {t.definitions.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          ) : null}
          <div class="muted">Ngữ cảnh ({word.contexts.length})</div>
          <ul class="context-list">
            {word.contexts.map((c) => (
              <li key={c.savedAt}>
                {c.sentence ? `“${c.sentence}”` : <span class="muted">(không có câu)</span>}
                {c.sentenceTranslation && <div class="muted">{c.sentenceTranslation}</div>}
                <a href={safeHref(c.url)} target="_blank" rel="noreferrer" title={c.url}>
                  {c.title || c.url}
                </a>
              </li>
            ))}
          </ul>

          {editing ? (
            <form class="row" onSubmit={submitEdit}>
              <input
                aria-label="Nghĩa mới"
                value={meaningDraft}
                onInput={(e) => setMeaningDraft((e.currentTarget as HTMLInputElement).value)}
                style={{ flex: 1 }}
              />
              <button class="btn btn-small btn-primary" type="submit">
                Lưu
              </button>
              <button class="btn btn-small" type="button" onClick={() => setEditing(false)}>
                Hủy
              </button>
            </form>
          ) : (
            <div class="row">
              <button class="btn btn-small" type="button" onClick={startEdit}>
                Sửa nghĩa
              </button>
              <button class="btn btn-small btn-danger" type="button" onClick={onDelete}>
                Xóa
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
