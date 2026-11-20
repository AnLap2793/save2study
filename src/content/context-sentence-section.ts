import { splitSentenceByWord } from '../srs/highlight-word-in-sentence';
import { el } from './dom-helpers';

export type SentenceTranslationState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; text: string }
  | { status: 'error'; message: string };

export interface ContextSentenceSection {
  element: HTMLDivElement;
  setTranslation(state: SentenceTranslationState): void;
}

/**
 * Mục "Câu ngữ cảnh" trong thẻ dịch: câu gốc (từ được tô đậm) và bản dịch câu,
 * hoặc nút "Dịch câu" khi chưa có bản dịch.
 */
export function createContextSentenceSection(sentence: string, word: string, onTranslate: () => void): ContextSentenceSection {
  const original = el(
    'div',
    { class: 's2s-sentence' },
    splitSentenceByWord(sentence, word).map((part) => (part.highlight ? el('b', {}, [part.text]) : part.text)),
  );
  const slot = el('div', { class: 's2s-sentence-translation' });
  const element = el('div', { class: 's2s-context-section' }, [el('div', { class: 's2s-label' }, ['Câu ngữ cảnh']), original, slot]);

  function translateButton(label: string): HTMLButtonElement {
    const b = el('button', { class: 's2s-btn s2s-btn-inline', type: 'button' }, [label]);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onTranslate();
    });
    return b;
  }

  return {
    element,
    setTranslation(state) {
      switch (state.status) {
        case 'idle':
          slot.replaceChildren(translateButton('Dịch câu'));
          break;
        case 'loading':
          slot.replaceChildren(el('span', { class: 's2s-meta' }, [el('span', { class: 's2s-spinner' }), 'Đang dịch câu…']));
          break;
        case 'done':
          slot.replaceChildren(state.text);
          break;
        case 'error':
          slot.replaceChildren(el('span', { class: 's2s-error' }, [state.message, ' ']), translateButton('Thử lại'));
          break;
      }
    },
  };
}
