# Implementation Plan: Cải thiện khung trò chuyện (Markdown, trình tự, hỏi đáp, auto approve)

**Feature**: `specs/011-chat-ux/spec.md` · **Branch**: `011-chat-ux`
**Ngày**: 2026-12-17 · **Phụ thuộc**: không chờ spec nào. Nên tách khi thực thi thành các nhánh nhỏ (Markdown / trình tự / `ask_user`+thẻ / auto-approve icon) vì `CONTRIBUTING.md` yêu cầu **một thay đổi mỗi nhánh/PR**.

## 0. Hiện trạng (đo được, không suy đoán)

- **Markdown**: renderer duy nhất `src/side-panel/Markdown.tsx` (`ReactMarkdown`+`remarkGfm`+`rehypeSanitize`; `schema` `clobberPrefix:'md-'`, protocols `href: http/https/mailto`, `src: http/https`; `urlTransform: safeUrl`; components `a`/`img`/`pre`/`table`). Chỉ dùng ở `Transcript.tsx` `RunView` (`nb-answer`). Văn bản model/agent khác qua `plain()`/`block()` (`Cards.tsx:12`,`:23`): `WriteCard` `d.intent` (`:115`), `InputCard` `d.message` (`:218`), `TakeoverCard` `d.message` (`:192`), `SkillSaveCard` `d.description`/`body`/`diff` (`:346`,`:361`,`:367`). CSS `.nb-answer`/`.nb-markdown`/`.nb-table*` (`src/ui/index.css:205-263`). Test `src/side-panel/__tests__/markdown-corpus.test.tsx`.
- **Trình tự**: `Transcript.tsx` `group()` (`:44`) gộp `assistant` liên tiếp vào `RunItem`; `RunView` (`:414`) vẽ một `Activity` (`Activity.tsx:69`) với **tất cả** `ToolRow` rồi tới text; dòng "Worked for {time}" (`activity.worked`); `settledBefore` (`:109`); dòng trạng thái tạm ở nhánh `working && !liveRun` (`:133`). `runRows` (`src/ui/protocol.ts:107`); `state.ts` `updateRow` (`:68`).
- **ask_user**: `AskUserArgsSchema` (`schemas.ts:190`), catalogue (`catalogue.ts:214`), tool `askUser` (`core/tools/ask.ts:11`), ports `AskRequest`/`AskAnswer` (`ports.ts:169-177`), prompt agent (`prompt.ts:90-93`), broker (`prompt-broker.ts:134`), thẻ `InputCard`/`TakeoverCard` (`Cards.tsx:210`/`:188`). `HIDDEN.ask_user=['timeoutMs']` (`src/agent/tools.ts:52`). Test `protocol.test.ts:54`, `prompt-broker.test.ts`.
- **Auto approve**: `PermissionMode` (`store/types.ts:5`); `ModeMenu` (`ui/mode-menu.tsx`) ở `Composer.tsx:635`; `Ctrl/Cmd+Shift+P` (`App.tsx:272`); `App.changeMode` (`:250`) + `AutoNotice` (`:528`); `AutoNotice` (`ui/auto-notice.tsx`); thanh công cụ `Composer.tsx:570-704` (mic `:656` chỉ khi `transcribe`, Send/Stop `:685`). Chưa có nút auto-approve.

## Constitution Check

`.specify/memory/constitution.md` vẫn là **mẫu chưa điền**; ràng buộc thực tế ở `AGENTS.md`. Spec này **đụng `src/browser-control/**`** (mở rộng `ask_user`) nhưng **không đổi bất biến**:
- Lớp vẫn **không** có model (`options` chỉ là dữ liệu model đưa vào, lớp chuyển tiếp).
- `ask_user` không nâng quyền; script luôn hỏi; pay/grant/secret/prompt là bước của người, không có Approve; site Ask vẫn hỏi.
- Không thêm entry point ngoài; không đổi `chrome.debugger`/Puppeteer/refs.
- `src/browser-control/**` không import ra ngoài; code ngoài chỉ dùng `src/browser-control/index.ts`.

Không có bảng Complexity Tracking.

Ràng buộc tự đặt sẽ giữ: `src/side-panel`/`src/options` không import `agent`/`extension`; không thêm phụ thuộc npm; mọi nhãn mới ở **bốn** catalogue.

## 1. Quyết định đã chốt

### A. Markdown mọi văn bản agent/model (US1/FR-001..006)

1. `Markdown.tsx`: tách `components`/`schema`/`urlTransform` dùng chung; thêm `MarkdownText({text, className})` (biến thể cho khối trong thẻ, cùng sanitize; không bọc `nb-answer`); giữ `Markdown` cho câu trả lời.
2. `Cards.tsx`: `InputCard`/`TakeoverCard` `d.message` → `MarkdownText`; `WriteCard` `d.intent` → `MarkdownText`; `SkillSaveCard` `d.description` → `MarkdownText`; **giữ** `plain()` cho site/target/action/reason/host và `<pre>` cho body/diff.
3. Giữ nút hành động của thẻ; nội dung Markdown không render `<button>`/HTML thô (sanitize đã chặn).
4. Rà cấu trúc FR-004 trong `Markdown.tsx`/`index.css`; bổ sung chỉ khi thiếu (hr/del/task list/code fence nhãn). Không đổi `schema`/`urlTransform`.

### B. Trình tự hội thoại, bỏ khung gộp (US2/FR-007..014)

5. `Transcript.tsx`: **bỏ** `RunItem`/`group()`; dựng danh sách item theo thứ tự entry; mỗi `assistant` entry render `StepList(entry.tools)` (mỗi row một dòng qua `runRows`, giữ lọc `done` + "opened") rồi `entry.text` (Markdown).
6. Dòng "opened" gắn vào **reply đầu** sau `user` entry có `opened: true`.
7. `Activity.tsx`: tách `StatusLine` (phase + thời gian, chỉ khi chạy) và `Step`/`StepList`; **bỏ** nhánh khối "Worked for" lưu lại; giữ `Row`/`phaseOf`/`elapsed`.
8. `Transcript.tsx`: khi `working`, render **một** `StatusLine` ở cuối; khi dừng, không render.
9. Giữ Copy/Edit/Restart/Retry, nhảy-tới-mới-nhất, auto-scroll-chỉ-khi-ở-đáy; gắn Copy/thời gian đáp án theo reply đã settle.

### C. ask_user có lựa chọn (US3/FR-015..024, FR-031)

10. Lớp — `AskUserArgsSchema` (giữ `strictObject`) thêm `header?` (1..60), `options?` (`{label 1..80, description? 1..200}`, 1..6), `multiple` (bool, mặc định false); `.describe()` ghi rõ options dùng cho `kind:'input'`.
11. Lớp — `AskRequest` thêm `header?`/`options?`/`multiple?`; `askUser` truyền qua; **giữ** pending modal, timeout, audit, `snapshot`. `AskAnswer.data` giữ `string` (nhiều nhãn nối `", "`).
12. Catalogue `ask_user` + prompt agent: nói có thể kèm options (nhãn + mô tả) và `multiple`; người dùng có thể tự nhập; `message` ngắn, Markdown.
13. Extension — `PromptBroker.ask` dựng `data` gồm `{message, site, header?, options?, multiple?}`.
14. Panel — `InputCard`: `d.message` → `MarkdownText`; nếu có `d.options`, render danh sách lựa chọn (`radiogroup` một / `group` nhiều), nhãn + mô tả; ô tự nhập luôn có; câu trả lời = nhãn đã chọn (nối) hoặc text; Answer vô hiệu khi chưa chọn/chưa text; Skip → `{outcome:'cancel'}`; giữ lọc số thẻ (`containsCardNumber`) và cảnh báo `card.input.noSecrets`.
15. Bàn phím thẻ: ↑/↓ di chuyển; `Space`/`Enter` chọn; `Enter` xác nhận; `Esc` = Skip; giữ luật "chỉ nhận phím khi có tiêu điểm".
16. Không options ⇒ `InputCard` y hệt hiện tại; `takeover` bỏ qua options (thẻ không đổi).

### D. Nút auto approve cạnh mic (US4/FR-025..030)

17. `src/ui/icons.tsx`: thêm SVG vendor (tia sét/khiên-kiểm).
18. `Composer.tsx`: thêm `button` icon trong hàng đáy **trước** nhánh mic (`:649`); `size-7 rounded-lg`; `aria-label`/`title` = nhãn + trạng thái + phím tắt; `aria-pressed={mode==='auto'}`; `data-role="auto-approve"`; `onClick={() => onMode(mode==='auto'?'ask':'auto')}`; trạng thái bật dùng token `nb-auto`.
19. Nút **luôn** render (ngoài nhánh `transcribe`), hiện cả khi mic ẩn; không tràn Send/Stop ở panel hẹp.
20. Trạng thái lấy từ `mode` (đã tính ở `App`); bấm đi qua `onMode` → `App.changeMode` (giữ `AutoNotice` một lần).

## 2. Thay đổi (theo tệp)

- **Markdown**: `src/side-panel/Markdown.tsx`; `src/side-panel/Cards.tsx`; `src/ui/index.css`; `src/side-panel/__tests__/markdown-corpus.test.tsx`, `cards.test.tsx`.
- **Trình tự**: `src/side-panel/Transcript.tsx`; `src/side-panel/Activity.tsx`; `src/side-panel/__tests__/transcript.test.tsx` (mới).
- **ask_user**: `src/browser-control/protocol/schemas.ts`; `catalogue.ts`; `src/browser-control/core/ports.ts`; `core/tools/ask.ts`; `src/agent/prompt.ts`; `src/extension/prompt-broker.ts`; `src/side-panel/Cards.tsx`; test `protocol.test.ts`, `prompt-broker.test.ts`, `cards.test.tsx`.
- **Auto approve**: `src/side-panel/Composer.tsx`; `src/ui/icons.tsx`; `src/side-panel/__tests__/composer.test.tsx` (mới).
- **Catalogues**: `src/ui/locales/en.json`,`zh_CN.json`,`zh_TW.json`,`vi.json` (nhãn mới của thẻ hỏi đáp + auto approve; có thể bỏ `activity.worked` nếu không dùng).
- **Docs**: `docs/features/agent-and-side-panel.md`, `docs/features/permission-modes.md`, `docs/browser-control/overview.md` (nếu liệt kê `ask_user`).

Không đổi: `PermissionMode`/`settings.defaultMode`, `AskAnswer` kiểu, `ConfirmRequest`/write cards, refs/sessions/Puppeteer, schema lưu trữ, manifest/quyền.

## 3. Kiểm thử

**Unit (Vitest):**
- Markdown: corpus cấu trúc + payload nguy hiểm; `cards.test.tsx` cho `InputCard` message Markdown; streaming delta.
- Trình tự: `transcript.test.tsx` — thứ tự bước/đoạn; không "Worked for"; opened ở đầu; status tạm hiện/ẩn; `done` ok không hiện.
- ask_user: schema (options hợp lệ/giới hạn/multiple mặc định); `prompt-broker.test.ts` (truyền + nhãn nối); `cards.test.tsx` (render lựa chọn; một/nhiều; tự nhập; tương thích ngược; takeover không đổi).
- Auto approve: `composer.test.tsx` (nút hiện có/không `transcribe`; `aria-pressed` theo `mode`; bấm gọi `onMode` đúng chiều).
- `src/ui/__tests__/catalogues.test.ts` cho khoá mới ở bốn catalogue.

**Chạy**: `pnpm prettier` · `pnpm lint` · `pnpm type-check` · `pnpm test` · `pnpm build`.

**Kiểm bằng trình duyệt (autorun, chạy tay — không ở CI):** thẻ `ask_user` Markdown + options (một/nhiều/tự nhập/bàn phím; không-options như cũ; takeover không đổi); transcript nhiều bước (trình tự, không khung, streaming); nút auto approve (Ask↔Auto, `AutoNotice` một lần, site Ask vẫn hỏi, mic ẩn vẫn hiện).

## 4. Hạn mức chốt

| Hạng mục | Giá trị |
|---|---|
| Renderer | 1 (`Markdown.tsx`; thêm biến thể `MarkdownText`) |
| Cấu trúc Markdown phải phủ | tiêu đề, list (lồng), task list, blockquote, hr, bảng, code inline/fenced, gạch ngang, autolink |
| Scheme cho phép | `http`, `https`, `mailto` |
| Khung "Worked for" | 0 |
| Dòng trạng thái tạm | 1 khi chạy, 0 khi dừng |
| Option của `ask_user` | 1..6; nhãn 1..80; mô tả 1..200; header 1..60 |
| `multiple` mặc định | false |
| Kiểu `AskAnswer.data` | `string` (không đổi) |
| Nút auto approve | 1, cạnh mic, hiện khi mic ẩn |
| Đổi bất biến `AGENTS.md` | không |

## 5. Rủi ro & xử lý

- **Gộp bốn thay đổi**: một spec nhưng **một nhánh/PR mỗi phần**; thứ tự đề xuất: Markdown → trình tự → ask_user+thẻ → auto-approve icon.
- **Markdown phá thẻ**: nội dung lớn trong thẻ nhỏ ⇒ kiểm cỡ chữ + cuộn; giới hạn `message` <=2000 đã có.
- **Lẫn văn bản trang vào Markdown**: chỉ đổi 4 chỗ văn bản model; test khẳng định site/target vẫn text thuần.
- **Bỏ khung gộp**: transcript dài hơn ⇒ mỗi bước một dòng gọn; kiểm cuộn/hiệu năng nhiều bước; giữ auto-scroll/streaming.
- **Đổi protocol lớp (`ask_user`)**: chỉ **thêm tùy chọn** (tương thích ngược); giữ `AskAnswer.data: string`; nhãn/mô tả render qua `MarkdownText` sanitize; giữ luật "thẻ nhận phím khi có tiêu điểm".
- **Auto approve trùng ModeMenu**: cả hai cùng `onMode`/`changeMode`; trạng thái chung từ `mode`; nhãn nói rõ là chế độ Auto; nhắc giới hạn (pay/secret/script là bước của người).
- **Nhãn `activity.worked`**: nếu bỏ khỏi catalogue phải bỏ ở **cả bốn** và cập nhật test số khoá.
