# Tasks: Cải thiện khung trò chuyện (Markdown, trình tự, hỏi đáp, auto approve)

**Feature**: `specs/011-chat-ux` · **Plan**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md)

**Tests**: có (unit bắt buộc — SC-001..SC-009).
**Phạm vi**: `src/side-panel/**`, `src/ui/**`, `src/browser-control/**` (chỉ mở rộng `ask_user`), `src/agent/prompt.ts`, `src/extension/prompt-broker.ts`, catalogues, docs. **Không** đổi `PermissionMode`/`settings.defaultMode`, `AskAnswer` kiểu, write cards, refs/sessions/Puppeteer, schema lưu trữ, manifest/quyền.
**Nhánh**: tách nhỏ khi làm — (A) Markdown, (B) trình tự, (C) `ask_user`+thẻ, (D) auto-approve icon.

## Phase 1: Setup

- [x] T001 [US1] `src/side-panel/Markdown.tsx`: tách `components`/`schema`/`urlTransform` dùng chung; thêm `MarkdownText({text, className})`; giữ `Markdown`.
- [x] T002 [P] [US1] Rà `Markdown.tsx` theo FR-004 (liệt kê cấu trúc thiếu: hr/del/task list/code fence nhãn) để xử ở Phase 3.
- [x] T003 [P] [US2] `src/side-panel/Activity.tsx`: tách `StatusLine` (phase + thời gian) và `Step`/`StepList`; **bỏ** khối "Worked for" lưu lại; giữ `phaseOf`/`elapsed`/`Row`.
- [x] T004 [P] [US4] `src/ui/icons.tsx`: thêm icon SVG vendor auto-approve (tia sét/khiên-kiểm), export.

## Phase 2: Foundational

- [x] T005 [US1] `src/ui/index.css`: lớp bao Markdown trong thẻ (cỡ nhỏ, gọn) — không đổi `.nb-answer`/`.nb-markdown`.
- [x] T006 [US3] `src/browser-control/protocol/schemas.ts`: `AskUserArgsSchema` thêm `header?` (1..60), `options?` (mảng `{label 1..80, description? 1..200}`, 1..6), `multiple` (bool mặc định false); `.describe()` nêu options dùng cho `kind:'input'`; cập nhật type.
- [x] T007 [US3] `src/browser-control/core/ports.ts`: `AskRequest` thêm `header?`/`options?`/`multiple?`.
- [x] T008 [US3] `src/browser-control/core/tools/ask.ts`: truyền `header`/`options`/`multiple`; **giữ** pending modal, timeout, audit, `snapshot`.
- [x] T009 [US3] `src/browser-control/protocol/catalogue.ts` + `src/agent/prompt.ts` (`:90-93`): mô tả/hướng dẫn `ask_user` có options (nhãn + mô tả) + `multiple`; `message` ngắn, Markdown; người dùng có thể tự nhập.
- [x] T010 [US3] `src/extension/prompt-broker.ts` `ask` (`:134`): `data` thêm `header`/`options`/`multiple` (khi có); `site` vẫn từ `tabUrl`.

## Phase 3: US1 — Markdown mọi văn bản agent/model (Priority: P1) 🎯 MVP

**Goal**: văn bản model/agent render Markdown sanitize; văn bản trang giữ text thuần.
**Independent Test**: thẻ `ask_user` message Markdown → phần tử; site/target vẫn text thuần; payload nguy hiểm bị chặn.

- [x] T011 [US1] `Cards.tsx` `InputCard`/`TakeoverCard`: `d.message` → `MarkdownText`.
- [x] T012 [US1] `Cards.tsx` `WriteCard`: `d.intent` → `MarkdownText`; **giữ** `plain()` cho site/target/action/reason/host.
- [x] T013 [US1] `Cards.tsx` `SkillSaveCard`: `d.description` → `MarkdownText`; body/diff **giữ** `<pre>`.
- [x] T014 [US1] Bổ sung cấu trúc thiếu (T002) nếu corpus cho thấy thiếu; **không** đổi `schema`/`urlTransform`.
- [x] T015 [P] [US1] `markdown-corpus.test.tsx`: corpus cấu trúc FR-004/FR-005 + test delta streaming; giữ nguyên nhóm payload nguy hiểm.
- [x] T016 [P] [US1] `cards.test.tsx`: `InputCard` message Markdown → `<strong>`/`<ul>`/`<code>`; payload nguy hiểm không render; nút Answer/Skip còn.

## Phase 4: US2 — Hội thoại theo trình tự (Priority: P1)

**Goal**: mỗi reply riêng theo thứ tự; mỗi bước một dòng; không khung gộp; status tạm.
**Independent Test**: dựng entries nhiều bước + nhiều reply ⇒ đúng thứ tự, không "Worked for"; status tạm hiện/ẩn.

- [x] T017 [US2] `Transcript.tsx`: bỏ `group()`/`RunItem`; render entry theo thứ tự; mỗi `assistant` hiện `StepList(entry.tools)` rồi text (Markdown).
- [x] T018 [US2] Gắn "opened" (`runRows` với `opened`) vào **reply đầu** sau `user` có `opened:true`; giữ lọc `done` ok.
- [x] T019 [US2] Khi `working`, render **một** `StatusLine`; khi dừng, không render.
- [x] T020 [US2] Gắn Copy/thời gian đáp án theo reply đã settle; giữ Edit/Restart/Retry/nhảy-tới-mới-nhất/auto-scroll.
- [x] T021 [P] [US2] `src/side-panel/__tests__/transcript.test.tsx` (mới): thứ tự; không "Worked for"; opened đầu lượt; status tạm hiện/ẩn; `done` ok không hiện, failed/skipped hiện.

## Phase 5: US3 — Khung hỏi đáp có lựa chọn (Priority: P1)

**Goal**: options (nhãn + mô tả), một/nhiều, tự nhập, bàn phím; tương thích ngược.
**Independent Test**: 3 options ⇒ 3 nút; chọn một ⇒ nhận nhãn; multiple ⇒ nhận nhiều; tự nhập ⇒ nhận văn bản; Skip ⇒ cancel.

- [x] T022 [US3] `Cards.tsx` `InputCard`: render danh sách lựa chọn (`radiogroup` một / `group` nhiều), nhãn + mô tả, chọn bằng bấm; giữ trạng thái.
- [x] T023 [US3] `InputCard`: ô tự nhập luôn có; Answer gửi nhãn đã chọn (nối `", "`) hoặc text; vô hiệu khi trống; Skip → `{outcome:'cancel'}`; giữ lọc số thẻ + `card.input.noSecrets`.
- [x] T024 [US3] Bàn phím thẻ: ↑/↓/`Space`/`Enter`/`Esc`; `role`/`aria-*`; giữ luật "nhận phím khi có tiêu điểm".
- [x] T025 [US3] Không options ⇒ `InputCard` như cũ; `takeover` bỏ qua options (không đổi).
- [x] T026 [P] [US3] `protocol.test.ts`: `AskUserArgsSchema` options hợp lệ; từ chối 0/>6, nhãn rỗng/dài, mô tả dài; `multiple` mặc định.
- [x] T027 [P] [US3] `prompt-broker.test.ts`: `ask` truyền `header`/`options`/`multiple`; `data` = nhãn nối cho nhiều lựa chọn.
- [x] T028 [P] [US3] `cards.test.tsx`: render lựa chọn; một/nhiều; tự nhập; options rỗng ⇒ như cũ; takeover không đổi.

## Phase 6: US4 — Nút Auto approve cạnh mic (Priority: P2)

**Goal**: icon cạnh mic bật/tắt Auto; phản ánh trạng thái; luôn hiện.
**Independent Test**: bấm ⇒ `onMode('auto')`/`onMode('ask')`; `aria-pressed` theo `mode`; hiện khi mic ẩn.

- [x] T029 [US4] `Composer.tsx`: thêm `button` icon trước nhánh mic (`:649`); `aria-label`/`title` (nhãn + trạng thái + phím tắt); `aria-pressed={mode==='auto'}`; `data-role="auto-approve"`; `onClick={() => onMode(mode==='auto'?'ask':'auto')}`.
- [x] T030 [US4] Trạng thái bật dùng token `nb-auto`; nút **luôn** render (ngoài `transcribe`); không tràn Send/Stop ở panel hẹp.
- [x] T031 [P] [US4] `src/side-panel/__tests__/composer.test.tsx` (mới): nút render có/không `transcribe`; `aria-pressed` theo `mode`; bấm gọi `onMode` đúng chiều.

## Edge Cases

- [x] T032 [US1] `plain()` vẫn cho văn bản trang/tiện ích; test khẳng định `*`/`#` trong site/target vẫn nguyên văn.
- [x] T033 [US1] Ảnh remote trong thẻ chỉ tải khi bấm; link sanitize + mở tab ngoài + hiện host.
- [x] T034 [US2] Lượt lỗi/dừng giữa: bước đã chạy vẫn theo trình tự; notice lỗi + Retry giữ nguyên.
- [x] T035 [US3] Timeout/withdrawn ⇒ thẻ đóng, model nhận `cancel`/`TIMEOUT`; `human` capability giữ nguyên.
- [x] T036 [US4] Chưa có hội thoại ⇒ đổi chế độ nháp; đang chạy ⇒ vẫn bật/tắt được; site Ask vẫn hỏi.

## Phase 7: Polish & Docs

- [x] T037 [P] Bốn catalogue: nhãn mới (thẻ hỏi đáp, auto approve); bỏ `activity.worked` nếu không dùng (cập nhật test số khoá).
- [x] T038 [P] `docs/features/agent-and-side-panel.md` (Markdown văn bản agent; transcript theo trình tự; `ask_user` options), `docs/features/permission-modes.md` (nút Auto cạnh mic + giới hạn), `docs/browser-control/overview.md` (nếu liệt kê `ask_user`).
- [x] T039 [P] Rà xác nhận **không** đổi bất biến `AGENTS.md`, `PermissionMode`/`defaultMode`, `AskAnswer` kiểu, write cards, refs/sessions/Puppeteer, schema lưu trữ, manifest/quyền.
- [x] T040 Chạy `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`; tất cả đạt.
- [x] T041 (tay, không CI) `pnpm autorun` các kịch bản: thẻ `ask_user` (options/tự nhập/bàn phím/không-options/takeover), transcript nhiều bước (trình tự/không khung/streaming), nút auto approve (Ask↔Auto/`AutoNotice`/mic ẩn).

## Dependencies & Execution Order

- **A. Markdown**: T001/T002 → T005 → T011–T014 → T015/T016.
- **B. Trình tự**: T003 → T017–T020 → T021.
- **C. ask_user**: T006 → T007 → T008 → T009 → T010 → T022–T025 → T026–T028.
- **D. Auto approve**: T004 → T029/T030 → T031.
- T037–T041 sau cùng.
- **MVP**: Markdown (A) — giá trị thấy ngay, ít rủi ro.
- Thứ tự nhánh đề xuất: A → B → C → D (một nhánh/PR mỗi phần).

## Notes

- `src/side-panel/**` không import `src/agent/**`/`src/extension/**`; chỉ protocol.
- `ask_user` vẫn là công cụ của lớp, không có model trong lớp; options chỉ là dữ liệu.
- Giữ `AskAnswer.data: string`; chỉ **thêm tùy chọn** vào schema (tương thích ngược).
- Giữ mọi bất biến `AGENTS.md`: script theo chính sách ghi (Auto hoặc site Allow chạy, Ask và site Ask hỏi); pay/secret/prompt là bước của người; không nâng quyền.
- Mọi nhãn mới ở **bốn** catalogue; không thêm phụ thuộc npm (icon SVG vendor).

## Phase 8: Convergence

- [x] T042 [US3] Giữ nguyên nhãn được chọn, kể cả khoảng trắng bên trong. Kiểm tra dữ liệu của đúng kết quả tool gần nhất (FR-018).
- [x] T043 [US4] Giữ Auto và mic liền nhau khi thu âm và ở panel hẹp. Kiểm tra vị trí và tràn hàng trong Chrome (FR-025, FR-028).

## Kết quả xác minh cục bộ (2026-12-17)

- T001–T021, T032–T034: kiểm tra Markdown, thẻ, thứ tự, trạng thái và streaming trong Vitest và Chrome (panel-chat, panel-runs, panel-screenshot-tab). GFM đã hỗ trợ cấu trúc cần thiết. Giữ nguyên bộ lọc URL, sanitize và khối nguồn skill.
- T022–T028, T035, T042: protocol.test.ts, prompt-broker.test.ts, cards.test.tsx và panel-questions. Chrome kiểm tra kết quả tool gần nhất cho một/nhiều nhãn, tự nhập, không có lựa chọn, Esc và takeover.
- T029–T031, T036–T039, T043: composer.test.tsx kiểm tra cả khi ẩn mic. Chrome kiểm tra chuyển Ask/Auto trước và trong lượt, thông báo một lần và thanh 240px. Kiểm tra catalogue và quy tắc quyền đều đạt.
- T040: Prettier, lint, type-check, test và build đạt với Node 24.22.1 và pnpm 10.34.7. Vitest đạt 1090, bỏ qua 6 test nhà cung cấp thật.
- T041: bốn kịch bản Chrome trên đạt với hồ sơ riêng. Trường hợp ẩn mic được kiểm tra ở cấp component vì App truyền null để giữ nút cấu hình khi chưa chọn model giọng nói.
- Converged sau hai lượt. Review chuẩn repo và spec đều đạt. Chỉ sửa cục bộ trên master theo yêu cầu.
