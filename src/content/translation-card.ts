import type { TranslationResult } from '../shared/translation-types';
import { createContextSentenceSection, type ContextSentenceSection, type SentenceTranslationState } from './context-sentence-section';
import { el } from './dom-helpers';
import { positionCard } from './popup-positioning';
import { stopSpeaking } from '../shared/pronunciation';
import { createSpeakerButton } from './speaker-button';

/** `already-saved`: từ và câu này đã có từ trước, lần lưu này không thêm gì nên không có gì để hoàn tác. */
export type SaveState = 'saving' | 'saved' | 'already-saved' | 'unsaved' | 'save-failed';

export interface CardHandlers {
  onUnsave(): void;
  onResave(): void;
  onRetry(): void;
  onTranslateSentence(): void;
  onOpenOptions(): void;
  onClose(): void;
}

export interface CardContext {
  sentence: string;
  sentenceTranslation?: string;
  /** Ngôn ngữ dự phòng để đọc từ khi provider không phát hiện được (vd. `lang` của trang). */
  fallbackLang?: string;
}

export interface TranslationCard {
  element: HTMLDivElement;
  /** `anchor` null: thẻ nằm cố định trong trang, không cần đặt vị trí. */
  showLoading(title: string, anchor: DOMRect | null): void;
  showResult(word: string, result: TranslationResult | null, errorMessage: string | null, saveState: SaveState, context: CardContext): void;
  /** Chế độ chỉ dịch: hiện đoạn gốc và bản dịch, không có trạng thái lưu. */
  showPassageResult(original: string, translation: string | null, errorMessage: string | null): void;
  setSaveState(state: SaveState): void;
  setSentenceTranslation(state: SentenceTranslationState): void;
  hide(): void;
  isOpen(): boolean;
}

const SAVE_STATUS_TEXT: Record<SaveState, string> = {
  saving: 'Đang lưu…',
  saved: '✓ Đã lưu',
  'already-saved': '✓ Đã có trong danh sách',
  unsaved: 'Đã bỏ lưu',
  'save-failed': 'Lưu thất bại',
};

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', { class: 's2s-btn', type: 'button' }, [label]);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

function listSection(label: string, items: string[] | undefined): Node | null {
  if (!items?.length) return null;
  return el('div', {}, [
    el('div', { class: 's2s-label' }, [label]),
    el('ul', { class: 's2s-list' }, items.map((item) => el('li', {}, [item]))),
  ]);
}

export function createTranslationCard(handlers: CardHandlers): TranslationCard {
  const element = el('div', { class: 's2s-card', role: 'dialog', 'aria-label': 'Bản dịch save2study', tabindex: '-1' });
  element.hidden = true;
  element.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') handlers.onClose();
  });

  let anchor: DOMRect | null = null;
  let statusNode: HTMLSpanElement | null = null;
  let actionSlot: HTMLSpanElement | null = null;
  let sentenceSection: ContextSentenceSection | null = null;

  function place(): void {
    if (!anchor) return;
    const { width, height } = element.getBoundingClientRect();
    const { left, top } = positionCard(anchor, { width, height }, { width: window.innerWidth, height: window.innerHeight });
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
  }

  function render(children: (Node | null)[]): void {
    element.replaceChildren(...children.filter((c): c is Node => c !== null));
    element.hidden = false;
    place();
  }

  function setSaveState(state: SaveState): void {
    if (!statusNode || !actionSlot) return;
    statusNode.textContent = SAVE_STATUS_TEXT[state];
    statusNode.dataset.state = state;
    actionSlot.replaceChildren();
    if (state === 'saved') actionSlot.append(button('Bỏ lưu', handlers.onUnsave));
    if (state === 'unsaved' || state === 'save-failed') actionSlot.append(button('Lưu lại', handlers.onResave));
  }

  function errorBlock(message: string | null): Node[] {
    return [
      el('div', { class: 's2s-error' }, [message ?? 'Không dịch được']),
      el('div', { class: 's2s-actions' }, [button('Thử lại', handlers.onRetry), button('Mở cài đặt', handlers.onOpenOptions)]),
    ];
  }

  return {
    element,
    showLoading(title, anchorRect) {
      anchor = anchorRect;
      sentenceSection = null;
      render([
        el('div', { class: 's2s-head' }, [el('span', { class: 's2s-word s2s-clamp' }, [title])]),
        el('hr', { class: 's2s-divider' }),
        el('div', { class: 's2s-meta s2s-loading', role: 'status' }, [el('span', { class: 's2s-spinner' }), 'Đang dịch…']),
      ]);
    },
    showResult(word, result, errorMessage, saveState, context) {
      statusNode = el('span', { class: 's2s-status', role: 'status' });
      actionSlot = el('span');
      sentenceSection = context.sentence ? createContextSentenceSection(context.sentence, word, handlers.onTranslateSentence) : null;
      sentenceSection?.setTranslation(context.sentenceTranslation ? { status: 'done', text: context.sentenceTranslation } : { status: 'idle' });

      // Câu người dùng đang đọc đứng ngay sau nghĩa; định nghĩa và ví dụ là phần đọc thêm.
      const contextNode = sentenceSection?.element ?? null;
      const body: (Node | null)[] = result
        ? [
            el('div', { class: 's2s-meaning' }, [result.translation]),
            result.contextualMeaning
              ? el('div', { class: 's2s-context' }, [el('span', { class: 's2s-meta' }, ['Trong câu này: ']), result.contextualMeaning])
              : null,
            contextNode,
            listSection('Các nghĩa', result.definitions),
            listSection('Ví dụ', result.examples),
          ]
        : [...errorBlock(errorMessage), contextNode];

      render([
        el('div', { class: 's2s-head' }, [
          el('span', { class: 's2s-word' }, [word]),
          createSpeakerButton(word, result?.detectedSourceLang || context.fallbackLang || 'en'),
          result?.phonetic ? el('span', { class: 's2s-phonetic' }, [`/${result.phonetic.replace(/^\/|\/$/g, '')}/`]) : null,
          result?.partOfSpeech ? el('span', { class: 's2s-pos' }, [result.partOfSpeech]) : null,
        ]),
        el('hr', { class: 's2s-divider' }),
        ...body,
        el('div', { class: 's2s-footer' }, [statusNode, actionSlot, button('Đóng', handlers.onClose)]),
      ]);
      setSaveState(saveState);
    },
    showPassageResult(original, translation, errorMessage) {
      statusNode = null;
      actionSlot = null;
      sentenceSection = null;
      render([
        el('div', { class: 's2s-label' }, ['Bản dịch đoạn (không lưu vào danh sách từ)']),
        el('div', { class: 's2s-passage-original' }, [original]),
        el('hr', { class: 's2s-divider' }),
        ...(translation !== null ? [el('div', { class: 's2s-passage-translation' }, [translation])] : errorBlock(errorMessage)),
        el('div', { class: 's2s-footer' }, [el('span', { class: 's2s-status' }), button('Đóng', handlers.onClose)]),
      ]);
    },
    setSaveState,
    setSentenceTranslation(state) {
      sentenceSection?.setTranslation(state);
      place();
    },
    hide() {
      stopSpeaking();
      element.hidden = true;
      element.replaceChildren();
      anchor = null;
      statusNode = null;
      actionSlot = null;
      sentenceSection = null;
    },
    isOpen: () => !element.hidden,
  };
}
