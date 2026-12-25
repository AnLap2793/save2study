# Kiến trúc hệ thống

> Trạng thái: **Giai đoạn 1 (MVP) và 2 (học) đã triển khai** (2026-11-20). Phần ghi "Giai đoạn 3" là thiết kế, chưa có code.

## 1. Tổng quan

Extension theo chuẩn **Chrome Manifest V3**, dựng bằng **WXT** (framework extension dựa trên Vite). Không có backend: mọi lời gọi dịch đi thẳng từ extension tới provider bằng key của người dùng.

```
┌─────────────── Trang web ───────────────┐
│  Content script (isolated world)        │
│  ├─ selection-watcher   bắt bôi đen     │
│  ├─ context-extractor   lấy câu chứa từ │
│  └─ Shadow DOM UI       icon + thẻ dịch │
└──────────────┬──────────────────────────┘
               │ runtime messages (typed)
┌──────────────▼──────────────────────────┐
│  Background service worker              │
│  ├─ message-router                      │
│  ├─ translation-service ─► providers/*  │──► Google / OpenAI-compatible /
│  ├─ translation-cache                   │    Anthropic / Gemini
│  ├─ vocabulary-repository (Dexie)       │
│  └─ badge-updater (số từ đến hạn)       │
└──────────────▲──────────────────────────┘
               │
┌──────────────┴──────────────────────────┐
│  Extension pages                        │
│  ├─ popup     tra nhanh, số từ đến hạn  │
│  ├─ options   provider, key, ngôn ngữ   │
│  └─ review    danh sách từ + flashcard  │
└─────────────────────────────────────────┘
```

## 2. Thành phần

### 2.1 Content script

- Lắng nghe `mouseup` và `keyup` (chọn bằng Shift + mũi tên), đọc `window.getSelection()`.
- Phân loại vùng chọn ([`selection-reader.ts`](../src/content/selection-reader.ts)): ≤ giới hạn lưu (mặc định 60 ký tự) là chế độ **lưu**; dài hơn nhưng ≤ 500 ký tự là chế độ **chỉ dịch** (icon khác, thẻ chỉ hiện bản dịch, không lưu).
- Bỏ qua khi: vùng chọn rỗng, không có chữ cái, dài hơn 500 ký tự, nằm trong `input`/`textarea`/`contenteditable`, hoặc domain nằm trong danh sách loại trừ.
- Định vị icon bằng `range.getBoundingClientRect()`; tự lật vị trí khi sát mép viewport.
- Render UI bằng `createShadowRootUi` của WXT để cô lập CSS.
- Chạy trong mọi khung (`allFrames`), nhưng khung nhúng chỉ dựng UI khi có vùng chọn hợp lệ, để không chèn gì vào quảng cáo hay trình soạn thảo. Trang loại trừ thì mọi khung bên trong cũng bị loại trừ.
- Luồng dịch → lưu → bỏ lưu nằm ở [`lookup-session.ts`](../src/content/lookup-session.ts), dùng chung cho thẻ nổi và cửa sổ tra từ.
- **Lấy câu ngữ cảnh:** từ node chứa vùng chọn, đi lên block cha gần nhất, lấy `textContent` rồi tách câu bằng `Intl.Segmenter` (granularity `sentence`), chọn câu chứa vùng chọn. Giới hạn 300 ký tự.
- **Tô từ đã lưu** ([`saved-word-highlighting.ts`](../src/content/saved-word-highlighting.ts), chỉ ở khung ngoài cùng, mặc định tắt): lấy danh sách từ qua `get-highlight-words`, đánh dấu bằng CSS Custom Highlight API nên không sửa DOM của trang. Màu tô nằm trong file CSS khai báo ở manifest để trang không vô tình gỡ mất. [`page-highlighter.ts`](../src/content/page-highlighter.ts) quét theo từng lượt lúc trình duyệt rảnh và theo dõi thay đổi bằng `MutationObserver`, tối đa 3000 chỗ tô. [`saved-word-matcher.ts`](../src/shared/saved-word-matcher.ts) tra theo từ đầu tiên và chỉ biên dịch regex khi cần, nên kho từ lớn không làm chậm lúc mở trang.
- Background ghi `vocabularyChangedAt` vào `storage.local` mỗi khi danh sách từ có thể đã đổi; các tab đang hiện lấy lại danh sách, tab ẩn đồng bộ khi được mở lại.
- **Không** giữ API key và **không** gọi mạng trực tiếp; mọi thứ đi qua background.
- **Phát âm:** dùng Web Speech API (`speechSynthesis`) ngay trong content script (và trong trang ôn tập, popup) — không cần quyền, key hay endpoint riêng. Ngôn ngữ đọc lấy từ `detectedSourceLang` của provider, dự phòng `lang` của trang rồi `en`. [`pickVoice`](../src/shared/pronunciation.ts) ưu tiên giọng khớp đủ locale, rồi giọng "Google …" (giọng mạng của Chrome, gần với Google Dịch).

### 2.2 Background service worker

- Nhận message, gọi provider, đọc/ghi IndexedDB, cập nhật badge.
- Service worker MV3 có thể bị tắt bất kỳ lúc nào: không giữ trạng thái trong biến toàn cục, mọi trạng thái cần thiết đọc lại từ storage.
- Badge số từ cần ôn ([`badge-updater.ts`](../src/background/badge-updater.ts)) được tính lại khi: extension cài/khởi động, alarm `refresh-due-badge` mỗi 30 phút (alarm chỉ tạo nếu chưa có), sau `save-word`/`unsave-word`, và khi trang extension gửi `refresh-badge` (ôn, hoàn tác, xóa, import, đổi cài đặt). Lỗi cập nhật badge không làm hỏng thao tác lưu.

- **Menu chuột phải và phím tắt** ([`selection-command.ts`](../src/background/selection-command.ts)): gửi `activate-selection` tới khung được bấm (menu) hoặc mọi khung (phím tắt, chỉ khung đang focus trả lời). Không khung nào xử lý được thì mở `lookup.html`; text truyền qua `storage.session` để không nằm trong lịch sử duyệt web. Phím tắt không đọc được vùng chọn trong PDF vì Chrome chỉ đưa text cho menu.

### 2.3 Extension pages

- **popup:** số từ cần ôn + nút "Ôn tập" (mở `review.html` trong tab mới), nhắc sao lưu, danh sách từ (tìm, xem ngữ cảnh, sửa nghĩa, xóa).
- **options:** cấu hình provider và ngôn ngữ, số từ mới mỗi ngày, danh sách domain loại trừ, export JSON/CSV/Anki và import JSON.
- **lookup:** cửa sổ tra từ cho menu và phím tắt.
- **review:** phiên flashcard cho các từ đến hạn. [`card-face.ts`](../src/srs/card-face.ts) chọn câu và kiểu thẻ (thường hoặc điền từ) chỉ dựa vào dữ liệu của từ, nên tải lại hay hoàn tác vẫn ra đúng thẻ cũ. Thẻ điền từ cần `state = Review`, `reps ≥ 3`, có nghĩa, và từ khớp nguyên vẹn trong câu. Thẻ chấm xong mà đến hạn lại trong 20 phút (vd. "Quên" → 1 phút) được xếp cuối hàng đợi để gặp lại trong phiên ([`review-queue.ts`](../src/srs/review-queue.ts)). Trạng thái phiên và các thao tác chấm, hoàn tác, sửa, xóa nằm trong [`use-review-session.ts`](../entrypoints/review/use-review-session.ts); mọi thao tác ghi DB dùng chung một khóa để phím bấm nhanh không chạy chồng.

Các trang extension đọc/ghi Dexie trực tiếp (cùng origin) rồi gửi `refresh-badge` để background cập nhật badge.

### 2.4 Lặp lại ngắt quãng (FSRS)

- Thư viện `ts-fsrs` 6, tham số mặc định (retention mong muốn 0.9, bật fuzz), bọc trong [`review-scheduler.ts`](../src/srs/review-scheduler.ts).
- Từ mới được tạo kèm thẻ mới đến hạn ngay, nhưng mỗi ngày chỉ đưa vào ôn tối đa `newWordsPerDay` từ mới (mặc định 10, lưu trước học trước); từ ôn lại không giới hạn. Ngày tính theo 0 giờ địa phương.
- [`loadReviewPlan`](../src/storage/review-repository.ts) là nơi duy nhất quyết định cần ôn gì. Badge, popup và trang ôn tập đều dùng nó để số từ không lệch nhau.
- Mỗi lần chấm ghi một bản ghi `reviewLogs` trong cùng transaction với `srs`. Bản ghi giữ trạng thái thẻ trước khi chấm, nên dùng được để hoàn tác, để đếm từ mới đã học hôm nay (`before.state = 0`), và để làm thống kê hoặc tối ưu FSRS về sau. Xóa từ thì xóa luôn lịch sử của nó.
- Trạng thái thẻ lưu trong `WordEntry.srs` với ngày dạng epoch ms để lưu IndexedDB và export JSON được.
- Ghi kết quả ôn không đổi `updatedAt` để thứ tự danh sách từ không bị xáo trộn.

### 2.4b Dịch câu ngữ cảnh

Bản dịch câu lưu theo từng ngữ cảnh (`WordContext.sentenceTranslation`), vì cùng một từ ở các câu khác nhau có bản dịch câu khác nhau. Thời điểm dịch:

| Khi nào | Provider AI | Provider Google |
|---|---|---|
| Lúc lưu từ | Dịch luôn trong cùng lần gọi (trường `sentenceTranslation` trong JSON); background chuyển nó từ bản dịch của từ sang ngữ cảnh khi lưu | Không tự dịch (tránh gấp đôi request vào endpoint không chính thức); thẻ có nút "Dịch câu" → `translate-sentence` rồi `save-sentence-translation` |
| Lúc ôn | Chỉ ở mặt sau; ngữ cảnh chưa có bản dịch thì tự dịch khi lật thẻ và lưu lại, lần sau không gọi nữa | Như AI |
| Bôi đen dài | `translate-sentence` với cả đoạn, không lưu | Như AI |

Provider có thêm `translateSentence({ text, targetLang })`: Google dùng cùng endpoint với `dt=t`; AI dùng prompt trả lời thuần văn bản (không JSON mode). Bản dịch câu không đi qua cache dịch.

### 2.5 Export / Import

Nguồn: [`src/data-transfer/`](../src/data-transfer/).

| Định dạng | Nội dung | Ghi chú |
|---|---|---|
| JSON | `{ format: "save2study-vocabulary", version: 1, exportedAt, words }`, mỗi từ đủ trường trừ `id`, kèm `reviews` (lịch sử ôn) nếu có | Bản sao lưu đầy đủ, import lại được |
| CSV | Một dòng mỗi từ: nghĩa, phiên âm, từ loại, định nghĩa, ví dụ, câu ngữ cảnh gần nhất và bản dịch của nó (`context_translation`), URL, ngày tạo, lần ôn kế | RFC 4180, có BOM UTF-8 cho Excel |
| Anki (`.txt`) | Header `#separator:Tab`, `#html:true`, `#notetype:Basic`, `#deck:save2study`, `#tags column:3`; mặt trước là từ + câu (từ in đậm), mặt sau là nghĩa, bản dịch câu và chi tiết | Anki ≥ 2.1.54; HTML được escape, tab/xuống dòng thay bằng dấu cách |

Import JSON kiểm tra từng trường và bỏ qua mục lỗi. Từ đã có (cùng `normalized + sourceLang + targetLang`) được gộp: hợp ngữ cảnh và tag, giữ nghĩa đang có, giữ lịch ôn có `last_review` mới hơn, thêm các lần ôn chưa có (so theo `reviewedAt`).

Popup nhắc sao lưu ([`backup-reminder.ts`](../src/storage/backup-reminder.ts)) khi đã 14 ngày chưa export JSON và có thay đổi từ lần đó; chưa từng export thì tính từ từ đầu tiên. Nút "Sao lưu" mở `options.html#data` thay vì tải ngay, vì hộp thoại lưu file có thể làm popup đóng giữa chừng. "Để sau" hoãn 7 ngày. Trạng thái nằm ở key `backupState` trong `storage.local`.

## 3. Hợp đồng message

Mọi message có trường `type`; định nghĩa kiểu ở một file dùng chung để content script và background không lệch nhau.

Nguồn: [`src/messaging/message-types.ts`](../src/messaging/message-types.ts). Mọi phản hồi lỗi có dạng `{ error: { code, message } }`.

| `type` | Payload gửi | Phản hồi |
|---|---|---|
| `translate` | `{ text, contextSentence?, skipCache? }` (ngôn ngữ đích lấy từ settings; `skipCache` dùng cho nút "Lưu và thử dịch") | `{ result: TranslationResult }` |
| `save-word` | `{ text, sourceLang, translation \| null, context: { sentence, url, title } }` | `{ wordId, isNew, contextSavedAt? }` |
| `unsave-word` | `{ saved }` — chính kết quả của `save-word` | `{ ok }`; xóa từ nếu lần lưu đó tạo từ mới, ngược lại chỉ gỡ ngữ cảnh vừa thêm |
| `get-word-status` | `{ text }` | `{ saved: boolean }` — icon đổi màu nếu từ đã có |
| `get-highlight-words` | `{ pageLang }` | `{ words }` — từ đã chuẩn hóa, cùng ngôn ngữ với trang nếu trang có khai báo |
| `get-word-summary` | `{ text }` | `{ summary: { text, meaning } \| null }` — chỉ đọc DB |
| `open-options` | `{}` | `{ ok }` — content script không tự mở được trang options |
| `refresh-badge` | `{}` | `{ due }` — trang extension gửi sau khi tự sửa DB (ôn, xóa, import) |
| `translate-sentence` | `{ text }` (≤ 500 ký tự) | `{ translation }` — dịch câu ngữ cảnh hoặc đoạn ở chế độ chỉ dịch |
| `save-sentence-translation` | `{ wordId, context: { url, sentence }, sentenceTranslation }` | `{ ok }` — gắn bản dịch vào ngữ cảnh khớp url + câu |

Background gửi tới content script một loại message (`TabMessage`): `activate-selection` `{ focusedFrameOnly }` → `{ handled, text? }`.

## 4. Lớp provider

```ts
interface TranslationProvider {
  id: string;
  translate(input: TranslateInput): Promise<TranslationResult>;
  translateSentence(input: { text: string; targetLang: string }): Promise<string>;
}

interface TranslateInput {
  text: string;
  contextSentence?: string;
  sourceLang?: string; // undefined = tự phát hiện
  targetLang: string;
}

interface TranslationResult {
  translation: string;          // nghĩa ngắn gọn nhất
  detectedSourceLang?: string;
  phonetic?: string;            // IPA
  partOfSpeech?: string;
  definitions?: string[];
  examples?: string[];
  contextualMeaning?: string;   // nghĩa trong câu ngữ cảnh (chỉ AI)
  sentenceTranslation?: string; // bản dịch cả câu (chỉ AI); khi lưu được chuyển sang WordContext
  providerId: string;
}
```

| Adapter | Trạng thái | Cách gọi | Ghi chú |
|---|---|---|---|
| `google-free` | Đã có | `translate.googleapis.com/translate_a/single?client=gtx&dt=t&dt=bd&dt=rm&hl={đích}` | Không chính thức, có thể bị chặn; gắn nhãn thử nghiệm. Phiên âm là dạng phiên âm từ điển của Google, không phải IPA; từ ít gặp có thể không có dữ liệu từ điển |
| `openai-compatible` | Đã có | `POST {baseUrl}/chat/completions` | Bao phủ OpenAI, Ollama, LM Studio, OpenRouter, DeepSeek, Groq. Gửi `response_format: json_object`; server trả HTTP lỗi khác 401/403/429 thì thử lại một lần không có trường này |
| `google-cloud` | Giai đoạn 3 | Cloud Translation API v2 với key | Chính thức, tính phí theo ký tự |
| `anthropic` | Giai đoạn 3 | `POST /v1/messages` | Cần header `anthropic-dangerous-direct-browser-access: true` |
| `gemini` | Giai đoạn 3 | Gemini `generateContent` | |

**Provider AI** dùng prompt yêu cầu trả về JSON đúng schema `TranslationResult` (bật JSON mode / structured output khi provider hỗ trợ). Kết quả luôn được validate; nếu parse lỗi hoặc thiếu `translation` thì trả lỗi `invalid-response` và không cache.

**Mã lỗi HTTP:** 401 là `invalid-api-key`, 403 là `forbidden` kèm gợi ý riêng theo provider, 429 là `rate-limited`, còn lại là `http-error`.

**Quyền mạng:** host cố định của các provider khai báo trong `host_permissions`. Với base URL tùy chỉnh, xin quyền lúc chạy qua `optional_host_permissions` + `chrome.permissions.request` khi người dùng lưu cấu hình.

**Lưu ý Ollama:** cần đặt biến môi trường `OLLAMA_ORIGINS` cho phép origin `chrome-extension://*`, nếu không request sẽ bị từ chối (403).

## 5. Lưu trữ

| Dữ liệu | Nơi lưu | Lý do |
|---|---|---|
| Cấu hình đầy đủ, API key (key `settings`) | `chrome.storage.local` | Không đồng bộ key qua tài khoản Google; chỉ background và trang options đọc |
| Cấu hình public (key `publicSettings`: độ dài tối đa, domain loại trừ) | `chrome.storage.local` | Bản sao không có key, ghi cùng lúc với `settings`; content script chỉ đọc key này |
| Từ vựng, lịch ôn, cache dịch | IndexedDB (Dexie) | Truy vấn/lọc/đánh index được, dung lượng lớn |

IndexedDB của extension nằm ở origin `chrome-extension://<id>`; chỉ background và extension pages truy cập. Content script lấy dữ liệu qua message.

### 5.1 Schema Dexie

```ts
interface WordEntry {
  id: number;
  text: string;            // dạng người dùng bôi đen
  normalized: string;      // lowercase, trim, gộp khoảng trắng — khóa chống trùng
  sourceLang: string;
  targetLang: string;
  translation: TranslationResult | null; // null khi dịch lỗi nhưng vẫn lưu từ
  meaningEdited?: boolean; // người dùng đã tự sửa nghĩa chính
  contexts: { sentence: string; url: string; title: string; savedAt: number; sentenceTranslation?: string }[];
  tags: string[];
  createdAt: number;
  updatedAt: number;
  srs: StoredCard;         // lịch ôn FSRS
}

interface StoredCard {     // Card của ts-fsrs, ngày dạng epoch ms
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;           // 0 New / 1 Learning / 2 Review / 3 Relearning
  last_review?: number;
}

interface ReviewLog {
  id: number;
  wordId: number;
  reviewedAt: number;
  grade: 'again' | 'hard' | 'good' | 'easy';
  before: StoredCard;      // trạng thái thẻ ngay trước khi chấm
}

interface TranslationCacheEntry {
  key: string;             // `${providerId}|${sourceLang}|${targetLang}|${normalized}`
  result: TranslationResult;
  createdAt: number;
}
```

Index hiện tại (xem [`vocabulary-database.ts`](../src/storage/vocabulary-database.ts)): `words: ++id, &[normalized+sourceLang+targetLang], normalized, createdAt, updatedAt, *tags, srs.due`; `translationCache: &key, createdAt`; `reviewLogs: ++id, wordId, reviewedAt`. Schema hiện ở version 3: v2 thêm `srs` cho từ cũ (đến hạn từ lúc lưu), v3 chỉ thêm bảng `reviewLogs`; không bước nào xóa dữ liệu. Cache dịch hết hạn sau 30 ngày và được dọn khi extension cài/khởi động; mỗi từ giữ tối đa 20 ngữ cảnh gần nhất.

**Gộp khi lưu trùng:** `sourceLang` là `auto` khi chưa biết ngôn ngữ nguồn (vd. dịch lỗi). Bản ghi `auto` và bản ghi đã biết ngôn ngữ của cùng từ, cùng ngôn ngữ đích được coi là một; khi biết ngôn ngữ thì bản ghi `auto` được cập nhật. Lần lưu sau thay bản dịch cũ, trừ nghĩa chính khi `meaningEdited` bật.

Cache dịch chỉ dùng khi **không** có câu ngữ cảnh hoặc provider không phải AI (nghĩa theo ngữ cảnh phụ thuộc câu nên không cache theo từ).

## 6. Bảo mật & quyền riêng tư

- Key chỉ được đọc trong background và trang options; content script chỉ đọc `publicSettings`. Đây là quy ước trong code: Chrome mặc định vẫn cho content script truy cập `storage.local`. Muốn chặn bằng `setAccessLevel` thì phải chuyển việc đọc `publicSettings` sang message trước, nếu không content script sẽ hỏng.
- Không có cách mã hóa key thật sự an toàn ở phía client; tài liệu và UI options phải nói rõ điều này.
- Văn bản chỉ được gửi ra ngoài khi người dùng chủ động dịch (icon, menu, phím tắt) hoặc khi trang ôn tập dịch câu đã lưu còn thiếu bản dịch; không gửi tự động khi bôi đen.
- Danh sách domain loại trừ mặc định gợi ý: trang ngân hàng, email, trình quản lý mật khẩu (người dùng tự sửa).
- Tô từ: danh sách nằm ở isolated world, nhưng vùng được tô nằm trong `CSS.highlights` của trang nên trang đọc được. Vì vậy tính năng mặc định tắt, Cài đặt nói rõ điều này, và sự kiện chuột do trang tự tạo không mở được ô nghĩa.
- Không dùng `eval`, không tải script từ xa (MV3 cấm sẵn).

## 7. Quyền khai báo trong manifest

Nguồn: [`wxt.config.ts`](../wxt.config.ts).

| Quyền | Dùng cho | Trạng thái |
|---|---|---|
| `storage` | Cấu hình, key | Đã khai báo |
| `unlimitedStorage` | IndexedDB không bị giới hạn khi kho từ lớn | Đã khai báo |
| content script `matches: ["<all_urls>"]` | Bắt bôi đen trên mọi trang, kể cả khung nhúng | Đã khai báo |
| `host_permissions` | `translate.googleapis.com`, `api.openai.com` | Đã khai báo |
| `optional_host_permissions: ["<all_urls>"]` | Base URL tùy chỉnh; trang options xin quyền `{scheme}://{host}/*` khi lưu | Đã khai báo |
| `alarms` | Cập nhật badge số từ đến hạn | Đã khai báo |
| `contextMenus` | Menu chuột phải | Đã khai báo |

## 8. Giới hạn đã biết

- Google Docs vẽ chữ bằng canvas: không đọc được vùng chọn.
- Trình xem PDF của Chrome: chỉ dùng được menu chuột phải, không có câu ngữ cảnh.
- Các trang `chrome://`, Chrome Web Store: content script không chạy.
- Khung `about:blank`/`srcdoc`: content script không chạy, chỉ dùng được menu chuột phải.
- Các trường hợp trên dự phòng bằng menu chuột phải / phím tắt (giai đoạn 3).
