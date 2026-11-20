import type { TranslationResult } from '../shared/translation-types';
import { el } from './dom-helpers';
import { positionCard } from './popup-positioning';

export type SaveState = 'saving' | 'saved' | 'unsaved' | 'save-failed';

export interface CardHandlers {
  onUnsave(): void;
  onResave(): void;
  onRetry(): void;
  onOpenOptions(): void;
  onClose(): void;
}

export interface TranslationCard {
  element: HTMLDivElement;
  showLoading(word: string, anchor: DOMRect): void;
  showResult(word: string, result: TranslationResult | null, errorMessage: string | null, saveState: SaveState): void;
  setSaveState(state: SaveState): void;
  hide(): void;
  isOpen(): boolean;
}

const SAVE_STATUS_TEXT: Record<SaveState, string> = {
  saving: 'Đang lưu…',
  saved: '✓ Đã lưu',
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

  return {
    element,
    showLoading(word, anchorRect) {
      anchor = anchorRect;
      render([
        el('div', { class: 's2s-head' }, [el('span', { class: 's2s-word' }, [word])]),
        el('hr', { class: 's2s-divider' }),
        el('div', { class: 's2s-meta' }, [el('span', { class: 's2s-spinner' }), 'Đang dịch…']),
      ]);
    },
    showResult(word, result, errorMessage, saveState) {
      statusNode = el('span', { class: 's2s-status', role: 'status' });
      actionSlot = el('span');
      const body: (Node | null)[] = result
        ? [
            el('div', { class: 's2s-meaning' }, [result.translation]),
            result.contextualMeaning
              ? el('div', { class: 's2s-context' }, [el('span', { class: 's2s-meta' }, ['Trong câu này: ']), result.contextualMeaning])
              : null,
            listSection('Nghĩa', result.definitions),
            listSection('Ví dụ', result.examples),
          ]
        : [
            el('div', { class: 's2s-error' }, [errorMessage ?? 'Không dịch được']),
            el('div', { class: 's2s-footer' }, [button('Thử lại', handlers.onRetry), button('Mở cài đặt', handlers.onOpenOptions)]),
          ];

      render([
        el('div', { class: 's2s-head' }, [
          el('span', { class: 's2s-word' }, [word]),
          result?.phonetic ? el('span', { class: 's2s-phonetic' }, [`/${result.phonetic.replace(/^\/|\/$/g, '')}/`]) : null,
          result?.partOfSpeech ? el('span', { class: 's2s-pos' }, [result.partOfSpeech]) : null,
        ]),
        el('hr', { class: 's2s-divider' }),
        ...body,
        el('hr', { class: 's2s-divider' }),
        el('div', { class: 's2s-footer' }, [statusNode, actionSlot, button('Đóng', handlers.onClose)]),
      ]);
      setSaveState(saveState);
    },
    setSaveState,
    hide() {
      element.hidden = true;
      element.replaceChildren();
      anchor = null;
      statusNode = null;
      actionSlot = null;
    },
    isOpen: () => !element.hidden,
  };
}
