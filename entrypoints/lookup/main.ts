import '../../src/ui/extension-page.css';
import './lookup.css';
import { CONTENT_UI_STYLES } from '../../src/content/content-ui-styles';
import { createLookupSession } from '../../src/content/lookup-session';
import { classifySelectionText, MAX_TRANSLATE_ONLY_LENGTH } from '../../src/content/selection-reader';
import { getLookupRequest, onLookupRequest, type LookupRequest } from '../../src/storage/lookup-request';
import { loadPublicSettings } from '../../src/storage/settings-store';

/** Trong cửa sổ riêng, thẻ dịch chiếm trọn cửa sổ thay vì nổi cạnh vùng chọn. */
const WINDOW_CARD_STYLES = `
:host { display: block; }
.s2s-card { position: static; width: auto; max-width: none; max-height: none; min-height: 100vh; border: 0; border-radius: 0; box-shadow: none; display: flex; flex-direction: column; }
.s2s-footer { margin-top: auto; }
`;

const NO_SELECTION_MESSAGE =
  'Phím tắt không đọc được vùng chọn ở trang này. Nếu extension vừa được cài hoặc cập nhật, hãy tải lại trang rồi thử lại. ' +
  'Với file PDF, hãy bôi đen từ, bấm chuột phải rồi chọn "Dịch … bằng save2study".';
const UNSUPPORTED_MESSAGE = `Chỉ dịch được đoạn có chữ và dài tối đa ${MAX_TRANSLATE_ONLY_LENGTH} ký tự. Hãy bôi đen đoạn ngắn hơn.`;

const session = createLookupSession(() => window.close());
const message = document.getElementById('message')!;
const shadow = document.getElementById('app')!.attachShadow({ mode: 'open' });
const style = document.createElement('style');
style.textContent = CONTENT_UI_STYLES + WINDOW_CARD_STYLES;
const root = document.createElement('div');
root.className = 's2s-root';
root.append(session.element);
shadow.append(style, root);

function showMessage(text: string): void {
  session.close();
  message.textContent = text;
  message.hidden = false;
}

async function show(request: LookupRequest | undefined): Promise<void> {
  if (!request?.text) return showMessage(NO_SELECTION_MESSAGE);
  const mode = classifySelectionText(request.text, (await loadPublicSettings()).maxSelectionLength);
  if (!mode) return showMessage(UNSUPPORTED_MESSAGE);
  message.hidden = true;
  // Không có trang để đọc nên không lấy được câu chứa từ.
  await session.start({ mode, text: request.text, rect: null, contextSentence: '', url: request.url, title: request.title });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') window.close();
});
onLookupRequest((request) => void show(request));
void getLookupRequest().then(show);
