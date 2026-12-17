# Feature Specification: Cải thiện khung trò chuyện (Markdown, trình tự, hỏi đáp, auto approve)

**Feature Branch**: `011-chat-ux`

**Created**: 2026-12-17

**Status**: Draft

**Input**: Yêu cầu người dùng gộp vào **một spec**: (1) cải thiện Markdown cho câu trả lời của AI, phần đặt câu hỏi cũng phải Markdown, **rà soát hết**; (2) bỏ **khung lịch sử chạy**, hội thoại hiện **lần lượt theo trình tự** giống UI Kilo/Cursor; (3) **khung hỏi đáp đúng chuẩn, có các lựa chọn** (tham khảo Kilo); (4) thêm **auto approve** — người dùng chốt là **một icon ở dưới chỗ mic**.

**Phụ thuộc**: không chờ spec nào. Liên quan: `specs/011` cũ không còn (đã gộp); `src/extension/layer.ts`/`run-manager.ts` cho chế độ Ask/Auto đã có; `src/ui/mode-menu.tsx`.

## Clarifications

### Session 2026-12-17

- Q: "Rà soát Markdown" áp dụng cho những văn bản nào do agent/model tạo ra? → A: **Mọi văn bản agent/model** — câu trả lời cuối, `message` của `ask_user`, mô tả/intent **do model viết** trên thẻ, mô tả + hướng dẫn của skill do agent viết. **Không** render Markdown cho văn bản **lấy từ trang** (site, target, tên/địa chỉ trang) hay **chuỗi cố định của tiện ích** (nhãn, nút, notice do worker viết) — chúng vẫn text thuần.
- Q: "Bỏ khung lịch sử chạy" bỏ đúng cái gì? → A: **Bỏ khối hoạt động gộp** (khung "Worked for {time}" + danh sách tool gộp của cả lượt). Thay bằng: **mỗi bước/tool một dòng riêng, theo trình tự** đã xảy ra, xen giữa các đoạn trả lời — như Kilo/Cursor. Chỉ số "đang chạy" vẫn có nhưng là **dòng tạm**, biến mất khi lượt xong.
- Q: Khung hỏi đáp (tham khảo Kilo) cần mức nào? → A: **Đầy đủ như Kilo** — `options` có **nhãn + mô tả**, chọn **một hoặc nhiều**, ô **tự nhập**, điều hướng phím, có Skip.
- Q: "Auto approve" thêm là gì (đã có chế độ Ask/Auto)? → A: **Một icon trong thanh công cụ, ngay cạnh nút mic**, bật/tắt nhanh chế độ **Auto**. Auto-approve **chính là chế độ Auto** đang có ⇒ **không** tạo mức quyền mới, **không** đổi bất biến.

Kết quả làm rõ **khớp** với FR/SC đã viết; `unresolved_clarifications: 0`.

**Mô tả lại Tính năng 2 (để chắc chắn hiểu đúng):** hiện tại các câu trả lời liên tiếp bị gộp thành một khối "lượt chạy" (khung "Worked for 12s" chứa tất cả bước tool, rồi mới tới các đoạn trả lời). Sau thay đổi: **không còn khung gộp**; toàn hội thoại là **một danh sách theo đúng thứ tự** — tin của bạn → từng bước (mỗi bước một dòng, có trạng thái, bấm mở chi tiết) → đoạn trả lời → bước tiếp → trả lời tiếp…, giống Kilo Code và Cursor.

## Bối cảnh

Bốn cải thiện đều ở **khung trò chuyện** (side panel) và chia sẻ cùng các component (`Transcript.tsx`, `Cards.tsx`, `Composer.tsx`). Một phần (options của `ask_user`) **chạm `src/browser-control/**`** — mở rộng công cụ `ask_user`, giữ mọi bất biến.

Hiện trạng đo được (không suy đoán):

- **Markdown**: renderer sanitize duy nhất `src/side-panel/Markdown.tsx` (`ReactMarkdown` + `remark-gfm` + `rehype-sanitize`, `clobberPrefix:'md-'`, `urlTransform` chỉ `http`/`https`/`mailto`; link hiện host và mở tab ngoài; ảnh remote chỉ tải khi bấm; bảng có Copy/Save CSV; `<pre>` có Copy). **Chỉ** dùng cho câu trả lời (`Transcript.tsx` `RunView` → `nb-answer`; CSS `.nb-markdown` `src/ui/index.css:205-263`). Văn bản model/agent **khác** đi qua `plain()`/`block()` (`Cards.tsx:12`,`:23`) nên `*`/`#`/`` ` `` hiện nguyên văn: `WriteCard` `d.intent` (`:115`), `InputCard` `d.message` (`:218`), `TakeoverCard` `d.message` (`:192`), `SkillSaveCard` `d.description`/`body`/`diff` (`:346`,`:361`,`:367`). Test: `src/side-panel/__tests__/markdown-corpus.test.tsx`.
- **Trình tự**: `Transcript.tsx` `group()` (`:44`) gộp các `assistant` liên tiếp vào một `RunItem`; `RunView` (`:414`) vẽ **một** khối `Activity` (`Activity.tsx:69`) chứa **tất cả** `ToolRow` của lượt rồi mới tới các text; dòng "Worked for {time}" (`activity.worked`); `settledBefore` (`:109`). `runRows` (`src/ui/protocol.ts:107`), `state.ts` `updateRow` (`:68`).
- **ask_user**: `AskUserArgsSchema` (`src/browser-control/protocol/schemas.ts:190`) chỉ có `tabId`, `message` (1..2000), `kind: 'takeover'|'input'`, `timeoutMs?`; `AskRequest`/`AskAnswer` (`src/browser-control/core/ports.ts:169-177`, `data?: string`); tool `askUser` (`core/tools/ask.ts:11`); extension `PromptBroker.ask` (`prompt-broker.ts:134`) dựng `{message, site}`; panel `InputCard` (`Cards.tsx:210`, ô nhập một dòng + Answer + Skip, lọc số thẻ) và `TakeoverCard` (`:188`); prompt agent (`src/agent/prompt.ts:90-93`). Test: `protocol.test.ts:54`, `prompt-broker.test.ts`.
- **Auto approve**: `PermissionMode = 'ask'|'auto'` (`src/store/types.ts:5`); `settings.defaultMode='ask'`, `autoNoticeShown`. `ModeMenu` (`src/ui/mode-menu.tsx`) ở `Composer.tsx:635`; phím `Ctrl/Cmd+Shift+P` (`App.tsx:272`); `App.changeMode` (`:250`) đổi chế độ + hiện `AutoNotice` một lần; thanh công cụ `Composer.tsx:570-704` (`+` → `ModeMenu` → `ModelMenu` → spacer → (đồng hồ) → **mic** `:656` (chỉ khi `transcribe` có) → **Send/Stop** `:685`). Chưa có nút auto-approve.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Markdown cho mọi văn bản agent/model (Priority: P1)

Lời dặn của agent trên thẻ (mục đích, câu hỏi `ask_user`, mô tả skill) hiển thị dưới dạng **Markdown đã sanitize** — danh sách, nhấn mạnh, code, liên kết — thay vì chữ thô lộ `*`/`#`. Câu trả lời của agent cũng được **rà soát** để phủ đủ cấu trúc Markdown.

**Why this priority**: Là yêu cầu đầu tiên, và là chỗ lệch rõ nhất (answer đã Markdown, thẻ chưa).

**Independent Test**: Gửi `ask_user` với `message` chứa `**đậm**`, `- a\n- b`, `` `code` ``, một link; xác nhận thẻ hiện đậm/list/code/link đã sanitize; payload nguy hiểm không render.

**Acceptance Scenarios**:

1. **Given** `ask_user` `message` là Markdown, **When** thẻ hiện, **Then** render thành phần tử (đậm, list, code, link) như câu trả lời.
2. **Given** thẻ ghi có `intent` Markdown, **When** hiện, **Then** `intent` render Markdown; phần lấy từ trang (site/target/action) vẫn text thuần.
3. **Given** skill do agent viết có mô tả/hướng dẫn Markdown, **When** thẻ lưu hiện, **Then** mô tả render Markdown, hướng dẫn hiện trong `<pre>` (không chạy).
4. **Given** nội dung chứa `<script>`/`onerror=`/`javascript:`, **When** render, **Then** không có script/handler/HTML thô/scheme nguy hiểm.
5. **Given** câu trả lời chứa tiêu đề/list lồng/`>`/`---`/task list/`~~`/autolink/```` ```ts ````, **When** render, **Then** mỗi cấu trúc tạo đúng phần tử; autolink trần **không** thành `<a>`.

### User Story 2 - Hội thoại hiện theo trình tự, bỏ khung lịch sử chạy (Priority: P1)

Người dùng đọc lại một lượt và thấy **đúng thứ tự**: tin của họ, rồi từng bước (mỗi bước một dòng riêng có trạng thái), xen giữa các đoạn trả lời — **không** còn khung gộp "Worked for …".

**Why this priority**: Yêu cầu trực tiếp; khung gộp làm mờ trình tự và khác Kilo/Cursor.

**Independent Test**: Cho agent chạy một lượt nhiều bước + nhiều đoạn trả lời; xác nhận mỗi bước một dòng theo thứ tự, mỗi đoạn ngay sau các bước của nó, không có khung gộp.

**Acceptance Scenarios**:

1. **Given** một lượt có nhiều bước + nhiều reply, **When** xem lại, **Then** mỗi bước và mỗi đoạn hiện lần lượt theo thứ tự; **không** có khung "Worked for".
2. **Given** một bước, **When** bấm dòng của nó, **Then** mở chi tiết (arguments đã che giá trị nhạy cảm, receipt, hint, thumbnail) tại chỗ.
3. **Given** `done` thành công, **When** hiện, **Then** không có dòng riêng cho nó (như hiện tại); `done` thất bại/bỏ vẫn hiện.
4. **Given** lượt đang chạy, **When** ở các pha, **Then** có **một** dòng trạng thái tạm ("đang nghĩ/đang làm/đang chờ bạn" + thời gian); khi lượt dừng, dòng đó **biến mất**.

### User Story 3 - Khung hỏi đáp có lựa chọn như Kilo (Priority: P1)

Agent hỏi một câu có vài lựa chọn; người dùng thấy câu hỏi (Markdown) và danh sách **nút lựa chọn (nhãn + mô tả)**, chọn **một hoặc nhiều**, hoặc **tự nhập**; trả lời được bằng bấm lẫn bàn phím.

**Why this priority**: Giá trị chính của "khung hỏi đáp đúng chuẩn"; Kilo là tham chiếu hành vi.

**Independent Test**: `ask_user` kind `input` với 3 `options`; thẻ hiện 3 nút có nhãn + mô tả; chọn một → model nhận **nhãn**; `multiple` → nhận nhiều; tự nhập → nhận văn bản; Skip → `cancel`.

**Acceptance Scenarios**:

1. **Given** có `options`, **When** thẻ hiện, **Then** mỗi option là nút có nhãn + mô tả, chọn được bằng bấm hoặc bàn phím.
2. **Given** chọn một (chế độ một) rồi Answer, **Then** model nhận đúng nhãn.
3. **Given** `multiple: true`, chọn nhiều rồi Answer, **Then** model nhận tất cả nhãn.
4. **Given** không option nào đúng, **When** gõ ô **tự nhập** rồi Answer, **Then** model nhận văn bản đã gõ.
5. **Given** thẻ mở, **When** `↑/↓`/`Space`/`Enter`/`Esc`, **Then** di chuyển/chọn/xác nhận/bỏ qua đúng; `role`/`aria-*` đúng.
6. **Given** `ask_user` **không** có `options`, **When** thẻ hiện, **Then** giống hệt hiện tại (ô nhập + Answer + Skip); `kind:'takeover'` không đổi.

### User Story 4 - Nút Auto approve cạnh mic (Priority: P2)

Người dùng thấy **một icon** cạnh nút mic trong thanh công cụ; bấm bật **auto-approve** (chế độ Auto), bấm lần nữa tắt (Ask); icon hiện rõ trạng thái.

**Why this priority**: Yêu cầu riêng, nhỏ, phụ thuộc chế độ đã có.

**Independent Test**: Bấm icon → sang Auto (icon đổi trạng thái, có `AutoNotice` một lần); bấm lần nữa → về Ask; trạng thái khớp khi đổi qua ModeMenu/phím tắt; icon vẫn hiện khi mic ẩn.

**Acceptance Scenarios**:

1. **Given** đang Ask, **When** bấm icon, **Then** sang Auto, icon "đang bật", lần đầu hiện `AutoNotice`.
2. **Given** đang Auto, **When** bấm icon, **Then** về Ask, icon về trạng thái nghỉ.
3. **Given** đổi qua ModeMenu hoặc `Ctrl/Cmd+Shift+P`, **When** nhìn icon, **Then** icon khớp chế độ hiện tại.
4. **Given** chưa chọn voice model (mic ẩn), **When** nhìn thanh công cụ, **Then** icon **vẫn hiện** và bấm được.

### Edge Cases

- **Văn bản KHÔNG phải model/agent** (lấy từ trang hoặc chuỗi tiện ích): vẫn text thuần, **không** render Markdown.
- **Ảnh/link trong thẻ**: giữ luật "ảnh remote chỉ tải khi bấm"; link sanitize + mở tab ngoài + hiện host.
- **Markdown trong thẻ**: nội dung dài/bảng/code trong thẻ nhỏ vẫn cuộn được, không tràn; `<pre>` không chạy.
- **Streaming**: phần đang chảy vào hiện đúng vị trí; không nhảy bố cục (US1+US2).
- **Lượt rất nhiều bước**: transcript dài vẫn cuộn mượt; auto-scroll chỉ khi ở đáy; có nút nhảy-tới-mới-nhất khi không ở đáy.
- **Nút hành động tin nhắn**: Copy/Edit/Restart/Retry giữ nguyên; quy tắc "chờ lượt dừng" giữ nguyên.
- **ask_user không options**: tương thích ngược, không nút thừa; **takeover** bỏ qua options.
- **ask_user giới hạn**: số option 1..6; nhãn 1..80; mô tả 1..200; header 1..60; vượt thì schema từ chối.
- **ask_user an toàn**: giữ cảnh báo không nhập mật khẩu/số thẻ/mã và lọc câu trả lời giống số thẻ; options không làm bỏ qua điều này.
- **Auto approve & bất biến**: site đặt **Ask** vẫn hỏi khi icon bật; thanh toán/cấp quyền/bí mật/hộp thoại `prompt` vẫn là bước của người ở mọi chế độ; ở chế độ Auto **script chạy không cần thẻ** (theo chính sách ghi); `AutoNotice` chỉ hiện một lần.
- **Auto approve ở panel hẹp**: nút `size-7` không đẩy Send/Stop tràn.
- **Chưa có hội thoại**: nút auto approve đổi chế độ nháp (cho hội thoại kế tiếp) như `changeMode` hiện tại.

## Requirements *(mandatory)*

### A. Markdown (US1)

- **FR-001**: Mọi văn bản **do agent/model viết** MUST render Markdown đã sanitize: câu trả lời cuối, `message` của `ask_user`, mục đích/intent do model viết trên thẻ, mô tả + hướng dẫn của skill do agent viết.
- **FR-002**: Văn bản **lấy từ trang** (site, target, action, tên/địa chỉ trang) và **chuỗi cố định của tiện ích** (nhãn, nút, notice) MUST giữ text thuần; MUST NOT render Markdown.
- **FR-003**: Renderer MUST dùng **cùng** cấu hình sanitize/handling như `Markdown.tsx` hiện có (chỉ `http`/`https`/`mailto`; HTML thô bỏ; ảnh remote chỉ tải khi bấm; link mở tab ngoài, hiện host).
- **FR-004**: Renderer MUST hiển thị đúng tiêu đề `h1`–`h3`, danh sách (kể cả lồng), **task list**, blockquote, đường kẻ ngang, **bảng** (Copy/Save CSV), **code inline** và **code fenced** (Copy), **gạch ngang**, và **autolink** theo luật hiện có.
- **FR-005**: Địa chỉ trần/autolink trần MUST **không** tự thành `<a>`.
- **FR-006**: Render Markdown MUST hoạt động khi **streaming** (delta) mà không nhảy bố cục.

### B. Trình tự hội thoại (US2)

- **FR-007**: Transcript MUST hiển thị hội thoại như **một danh sách theo thứ tự xảy ra**; mỗi `assistant` reply hiện **riêng** (không gộp các reply liên tiếp).
- **FR-008**: Mỗi **bước tool** MUST là **một dòng riêng**, đúng vị trí theo thứ tự, giữ trạng thái + chi tiết mở-rộng (arguments đã che giá trị nhạy cảm, receipt, hint, thumbnail).
- **FR-009**: Hệ thống MUST **bỏ khối gộp** "Worked for {time}" và danh sách tool gộp của một lượt.
- **FR-010**: Trong lúc chạy, MUST có **một dòng trạng thái tạm** ("đang nghĩ/đang làm/đang chờ bạn" + thời gian) và MUST **ẩn khi lượt dừng**.
- **FR-011**: Mỗi đoạn trả lời MUST đứng **ngay sau các bước của nó**; nhiều đoạn trong lượt hiện tách nhau, đúng thứ tự.
- **FR-012**: Bước `done` thành công MUST **không** hiện dòng riêng; thất bại/bỏ vẫn hiện.
- **FR-013**: Dòng "đã đọc trang" (opened) của lượt MUST đứng ở **đầu lượt**.
- **FR-014**: Các hành vi hiện có MUST giữ: thời gian tin nhắn, Copy, Edit, Restart, Retry, nhảy-tới-mới-nhất, auto-scroll-chỉ-khi-ở-đáy, thông báo lỗi + Retry.

### C. Khung hỏi đáp có lựa chọn (US3)

- **FR-015**: `ask_user` MUST nhận, cho `kind: 'input'`, một danh sách **options** (mỗi option: **nhãn** bắt buộc, **mô tả** tùy chọn), cờ **`multiple`** (mặc định false), và **`header`** ngắn (tùy chọn).
- **FR-016**: `ask_user` MUST vẫn nhận `message` (câu hỏi) và render nó dưới dạng **Markdown đã sanitize** (theo mục A).
- **FR-017**: Thẻ MUST hiển thị mỗi option thành một lựa chọn có **nhãn + mô tả**; chế độ **một** chọn tối đa một, chế độ **nhiều** chọn nhiều.
- **FR-018**: Thẻ MUST luôn cho **tự nhập** câu trả lời; câu trả lời gửi cho model là **các nhãn đã chọn** (nhiều nhãn nối) **hoặc** văn bản tự nhập.
- **FR-019**: Thẻ MUST hỗ trợ bàn phím: di chuyển giữa lựa chọn và ô tự nhập; chọn `Space`/`Enter`; xác nhận `Enter`/Answer; bỏ qua `Esc`/Skip; `role`/`aria-*` đúng.
- **FR-020**: Không có `options` ⇒ hành vi **giữ nguyên** (tương thích ngược); `kind:'takeover'` bỏ qua `options`.
- **FR-021**: `AskRequest`/`AskAnswer` của lớp MUST mang thêm `header?`/`options?`/`multiple?`; `AskAnswer.data` vẫn là **một chuỗi** (nhãn nối, hoặc văn bản tự nhập).
- **FR-022**: Schema MUST ràng buộc số option (1..6), độ dài nhãn (1..80), mô tả (1..200), header (1..60).
- **FR-023**: Prompt agent MUST hướng dẫn dùng `options` khi câu trả lời là một tập lựa chọn, dùng `multiple` khi cần nhiều, `message` ngắn rõ.
- **FR-024**: Khung hỏi đáp MUST giữ cảnh báo không nhập mật khẩu/số thẻ/mã và việc lọc câu trả lời giống số thẻ.

### D. Auto approve (US4)

- **FR-025**: MUST có **một icon** nút trong thanh công cụ composer, **cạnh nút mic** (cùng hàng, trước mic), bật/tắt **auto-approve** (chế độ Auto).
- **FR-026**: Bấm icon MUST đổi chế độ giữa **Ask** và **Auto** qua cùng đường với `ModeMenu`/phím tắt (`onMode`), áp cho hội thoại hiện tại hoặc kế tiếp.
- **FR-027**: Icon MUST **phản ánh trạng thái** chế độ hiện tại, gồm khi đổi từ ModeMenu/phím tắt; MUST có nhãn/tooltip rõ + `aria-pressed`; bật/tắt được bằng `Enter`/`Space`.
- **FR-028**: Icon MUST **luôn hiện** (không phụ thuộc mic/voice model) và MUST NOT làm tràn Send/Stop ở panel hẹp.
- **FR-029**: Lần đầu bật Auto qua icon MUST hiện `AutoNotice` **một lần** (theo `settings.autoNoticeShown`), MUST NOT lặp.
- **FR-030**: Icon MUST dùng **SVG vendor** trong `src/ui/icons.tsx` (không thêm phụ thuộc npm).

### E. Ràng buộc chung

- **FR-031**: Mọi thay đổi MUST **giữ mọi bất biến** trong `AGENTS.md`: lớp không có model; `ask_user` không nâng quyền; script theo cùng **chính sách ghi** (Auto hoặc site Allow chạy không thẻ; Ask và site Ask hỏi trước); thanh toán/cấp quyền/nhập bí mật/hộp thoại `prompt` là bước của người ở mọi chế độ và không có Approve; site Ask vẫn hỏi.
- **FR-032**: `src/side-panel/**` và `src/options/**` MUST NOT import `src/agent/**`/`src/extension/**`; giao tiếp qua protocol.
- **FR-033**: Mọi chuỗi UI mới/đổi MUST có ở **bốn** catalogue (`en`/`zh_CN`/`zh_TW`/`vi`).
- **FR-034**: MUST NOT đổi `PermissionMode`, `settings.defaultMode`, schema lưu trữ, `manifest`/quyền, hay thêm phụ thuộc npm.

### Key Entities

- **Văn bản model/agent** và **văn bản trang/tiện ích**: loại render Markdown vs text thuần.
- **Bước (tool step)** và **reply (assistant entry)**: đơn vị hiển thị theo trình tự trong transcript.
- **Dòng trạng thái tạm**: chỉ số "đang nghĩ/đang làm/đang chờ bạn" khi chạy.
- **Option**: lựa chọn agent đưa ra — `label` (bắt buộc), `description` (tùy chọn).
- **Câu hỏi `ask_user`**: `message` (Markdown) + `header` + `options` + `multiple`; `kind` `input`/`takeover`.
- **Auto-approve toggle**: nút icon cạnh mic; trạng thái = `mode === 'auto'`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **100%** văn bản model/agent ở FR-001 render Markdown; **0** chỗ còn lộ `*`/`#`/`` ` `` thô cho văn bản model viết.
- **SC-002**: **100%** payload nguy hiểm trong `markdown-corpus.test.tsx` vẫn bị chặn ở mọi nơi render; corpus phủ đủ cấu trúc FR-004/FR-005.
- **SC-003**: Với một lượt N bước + M đoạn, transcript hiện **đúng N dòng bước** (trừ `done` ok) và **đúng M đoạn**, **đúng thứ tự**; **0** khung "Worked for".
- **SC-004**: Trong lúc chạy có **đúng một** dòng trạng thái tạm; khi lượt dừng **không còn**.
- **SC-005**: `ask_user` với 3 options ⇒ thẻ hiện **3** lựa chọn nhãn + mô tả; chọn một ⇒ model nhận **đúng nhãn**; `multiple` ⇒ nhận nhiều; tự nhập ⇒ nhận văn bản (test broker + schema + thẻ).
- **SC-006**: Thao tác chỉ-bàn-phím ở thẻ hỏi đáp (di chuyển/chọn/xác nhận/Esc) đạt **100%** kịch bản; `ask_user` không options chạy y hệt trước; takeover không đổi.
- **SC-007**: Icon auto-approve hiện ở mọi trạng thái composer (có/không voice model); bấm đổi Ask↔Auto; `aria-pressed` khớp chế độ hiện tại trong **100%** trường hợp; `AutoNotice` hiện **đúng một lần**.
- **SC-008**: site Ask vẫn hỏi khi icon bật; pay/grant/secret/prompt **không** bị auto-approve, còn **script theo chính sách ghi** (Auto hoặc site Allow chạy không thẻ; Ask và site Ask hỏi trước).
- **SC-009**: `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; test hiện có không hồi quy.

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

- **Markdown**: `src/side-panel/Markdown.tsx` (thêm biến thể `MarkdownText` cho thẻ), `src/side-panel/Cards.tsx`, `src/ui/index.css`, `src/side-panel/__tests__/markdown-corpus.test.tsx` + `cards.test.tsx`.
- **Trình tự**: `src/side-panel/Transcript.tsx`, `src/side-panel/Activity.tsx`, test transcript mới.
- **ask_user**: `src/browser-control/protocol/schemas.ts`, `catalogue.ts`, `core/ports.ts`, `core/tools/ask.ts`, `src/agent/prompt.ts`, `src/extension/prompt-broker.ts`, `src/side-panel/Cards.tsx`; test `protocol.test.ts`, `prompt-broker.test.ts`, `cards.test.tsx`.
- **Auto approve**: `src/side-panel/Composer.tsx`, `src/ui/icons.tsx`, catalogues, test composer mới.
- **Docs**: `docs/features/agent-and-side-panel.md`, `docs/features/permission-modes.md`, `docs/browser-control/overview.md` (nếu liệt kê `ask_user`).

## Assumptions

- Văn bản model viết **không đáng tin về markup**: vẫn sanitize chặt; Markdown không sinh HTML thô hay chạy mã.
- "Giống Kilo/Cursor" là **tham chiếu hành vi** (thứ tự tuần tự; options nhãn + mô tả; một/nhiều; tự nhập; bàn phím), không sao chép mã.
- Các bước vẫn **hiện sau khi lượt xong** (một dòng mỗi bước, gấp chi tiết); chỉ bỏ **khung gộp**.
- "Auto approve" = chế độ **Auto** đang có; nút là lối tắt, **không** phải mức quyền mới.
- Icon SV tự vendor; không thêm phụ thuộc npm.
- Gộp bốn yêu cầu vào một spec để thiết kế nhất quán và vì chúng chia sẻ cùng màn hình/component; khi thực thi vẫn theo `CONTRIBUTING.md` (**một thay đổi mỗi nhánh/PR**) — nên tách nhánh nhỏ: Markdown, trình tự, `ask_user`+thẻ, auto-approve icon.
