# save2study

Extension Chrome giúp bạn **lưu từ mới ngay khi đọc web** và **ôn lại bằng flashcard lặp lại ngắt quãng**.

Bôi đen một từ → bấm icon nổi → xem nghĩa, nghe phát âm, và từ được lưu kèm câu chứa nó. Khi rảnh, mở trang ôn tập để ôn những từ đến hạn.

<p>
  <img src="docs/images/translation-card.png" alt="Thẻ dịch: nghĩa, phiên âm, nút loa, câu ngữ cảnh và bản dịch câu" width="340">
  <img src="docs/images/popup-word-list.png" alt="Popup: số từ cần ôn và danh sách từ đã lưu" width="300">
</p>

## Tính năng

- **Bôi đen → dịch → lưu.** Từ được tự lưu cùng câu ngữ cảnh, URL và tiêu đề trang. Lưu lại cùng một từ ở trang khác sẽ gộp thêm ngữ cảnh, không tạo bản trùng và không ghi đè nghĩa bạn đã tự sửa. Có nút "Bỏ lưu" để hoàn tác.
- **Menu chuột phải và phím tắt.** Bôi đen rồi nhấn Alt+S, hoặc bấm chuột phải và chọn "Dịch … bằng save2study". Trong file PDF và ô nhập, menu hiện kết quả ở cửa sổ riêng, không kèm câu ngữ cảnh.
- **Tô từ đã lưu khi đọc web** (mặc định tắt, bật trong Cài đặt). Gặp lại từ đã lưu ở trang khác thì từ đó được tô nền; rê chuột vào để xem nghĩa.
- **Dịch câu ngữ cảnh.** Provider AI dịch luôn cả câu trong cùng lần gọi; với Google, bấm "Dịch câu" khi cần.
- **Chế độ chỉ dịch.** Bôi đen cả câu/đoạn dài (tối đa 500 ký tự) để xem bản dịch mà không làm đầy danh sách từ.
- **Phát âm.** Nút loa cạnh từ: bấm lần đầu đọc thường, bấm lần nữa đọc chậm.
- **Ôn tập bằng flashcard (FSRS).** Space lật thẻ, phím 1–4 chấm Quên / Khó / Được / Dễ. Mặt trước chỉ có từ và câu gốc; nghĩa và bản dịch câu nằm ở mặt sau. Mỗi lần ôn dùng một câu đã lưu khác. Chấm nhầm thì bấm Z để hoàn tác; thấy nghĩa sai thì sửa hoặc xóa từ ngay trên thẻ.
- **Điền từ vào câu.** Từ đã quen (sau ít nhất 3 lần ôn) được che trong câu bạn từng đọc, chỉ hiện nghĩa để bạn tự nhớ ra. Tắt được trong Cài đặt.
- **Giới hạn từ mới mỗi ngày** (mặc định 10, đổi trong Cài đặt) để phiên ôn không bị dồn khi bạn lưu nhiều từ cùng lúc.
- **Badge** trên icon extension hiện số từ cần ôn hôm nay.
- **Export / Import:** JSON (sao lưu đầy đủ gồm lịch sử ôn, import lại được), CSV (mở bằng Excel), Anki (`.txt` cho Anki 2.1.54+). Popup nhắc khi đã 14 ngày chưa sao lưu.
- **Tự chọn provider dịch:** Google Translate miễn phí, hoặc bất kỳ API chuẩn OpenAI (OpenAI, OpenRouter, DeepSeek, Groq, Ollama, LM Studio…) với key của chính bạn.

<img src="docs/images/review-flashcard.png" alt="Trang ôn tập flashcard với 4 nút chấm điểm và khoảng thời gian tới lần ôn kế" width="640">

## Cài đặt

1. Tải file `save2study-x.y.z-chrome.zip` ở [trang Releases](https://github.com/AnLap2793/save2study/releases/latest) và giải nén.
2. Mở `chrome://extensions`, bật **Developer mode**.
3. Bấm **Load unpacked** và chọn thư mục vừa giải nén.

Chạy trên Chrome và các trình duyệt nhân Chromium (Edge, Cốc Cốc, Brave).

**Cập nhật lên bản mới:** giải nén **đè lên đúng thư mục cũ** rồi bấm nút tải lại (↻) của extension. Chrome nhận diện extension "Load unpacked" theo đường dẫn thư mục, nên nếu giải nén sang thư mục khác bạn sẽ không thấy dữ liệu cũ. Hãy **Export JSON** trước khi cập nhật: bản mới có thể nâng cấu trúc dữ liệu, sau đó bản cũ không mở lại được.

## Cấu hình provider dịch

Mở trang **Cài đặt** (nút "Cài đặt" trong popup, hoặc chuột phải icon → Options).

| Provider | Cần gì | Ghi chú |
|---|---|---|
| Google Translate (mặc định) | Không cần gì | Dùng endpoint không chính thức, có thể bị giới hạn bất kỳ lúc nào. Không có nghĩa theo ngữ cảnh. |
| AI — chuẩn OpenAI | Base URL, model, API key (nếu dịch vụ yêu cầu) | Có mục "Dịch vụ AI" điền sẵn cho OpenAI, OpenRouter, DeepSeek, Groq, Ollama, LM Studio. Cho nghĩa theo ngữ cảnh và bản dịch câu ngay khi tra. |

- Khi lưu một base URL mới, Chrome sẽ hỏi quyền truy cập host đó.
- **Ollama:** cần đặt biến môi trường `OLLAMA_ORIGINS=chrome-extension://*` rồi khởi động lại Ollama, nếu không request sẽ bị từ chối.
- Nút "Lưu và thử dịch" trên trang Cài đặt lưu cấu hình rồi dịch thử một từ để kiểm tra.

## Quyền riêng tư

- Dữ liệu từ vựng và lịch ôn chỉ lưu **trên máy bạn** (IndexedDB). Không có server riêng, không thu thập dữ liệu.
- Văn bản chỉ được gửi đi khi bạn **chủ động dịch** (bấm icon, menu chuột phải hoặc phím tắt), và khi trang ôn tập dịch một câu đã lưu chưa có bản dịch. Nơi nhận là provider bạn chọn (Google hoặc dịch vụ AI của bạn).
- API key lưu trong `chrome.storage.local` trên máy này, không được đưa vào trang web, và chỉ gửi tới base URL bạn cấu hình. Extension không thể mã hóa key tuyệt đối an toàn — nên dùng key có giới hạn chi tiêu.
- Khi bật tô từ, trang web bạn mở có thể nhận ra những từ đang được tô. Việc tô từ và xem nghĩa khi rê chuột chỉ dùng dữ liệu trên máy, không gửi gì tới provider.
- Có thể tắt icon và tô từ trên những trang nhạy cảm (ngân hàng, email…) trong mục "Không hiện icon và không tô từ trên các domain". Menu chuột phải và phím tắt vẫn dùng được ở đó vì bạn phải chủ động bấm.

## Giới hạn đã biết

- Không hoạt động trên Google Docs và các trang `chrome://`. Trong trình xem PDF của Chrome chỉ dùng được menu chuột phải.
- Tô từ chỉ khớp đúng dạng đã lưu (lưu "run" thì không tô "running"), không chạy trong khung nhúng, và chỉ tô từ cùng ngôn ngữ mà trang khai báo.
- Menu chuột phải và phím tắt mới được kiểm bằng sự kiện giả lập trong Chromium, chưa bấm thử trên menu thật, nhất là trong file PDF.
- Provider AI mới được kiểm bằng test với phản hồi giả lập, chưa chạy với key thật.
- File Anki chưa được thử import vào ứng dụng Anki thật.

## Phát triển

Yêu cầu: Node.js 22+ và pnpm 10.

```bash
pnpm install
pnpm dev        # mở Chrome có sẵn extension, tự reload khi sửa code
pnpm compile    # kiểm tra kiểu TypeScript
pnpm test       # unit test (Vitest)
pnpm build      # build vào .output/chrome-mv3
pnpm zip        # tạo file zip để phát hành
```

Công nghệ: [WXT](https://wxt.dev) (Chrome MV3), TypeScript, Preact, Dexie (IndexedDB), [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs), Vitest.

Tài liệu chi tiết trong [`docs/`](docs/):

- [Tổng quan & yêu cầu](docs/project-overview-pdr.md)
- [Kiến trúc hệ thống](docs/system-architecture.md)
- [Tóm tắt codebase](docs/codebase-summary.md)
- [Chuẩn code](docs/code-standards.md)
- [Hướng dẫn thiết kế UI](docs/design-guidelines.md)
- [Build & phát hành](docs/deployment-guide.md)
- [Lộ trình](docs/project-roadmap.md)
