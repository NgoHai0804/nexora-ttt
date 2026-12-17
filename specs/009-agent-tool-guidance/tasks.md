# Tasks: Cập nhật hướng dẫn tool và system prompt cho agent

**Feature**: `specs/009-agent-tool-guidance` · **Plan**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md)

**Tests**: có (unit prompt bắt buộc — SC-004).
**Phạm vi**: chỉ `src/agent/prompt.ts` + test + `docs/features/agent-and-side-panel.md`. Không thêm tool, schema, quyền, locale.

## Phase 1: Setup

Không có — thay đổi thuần văn bản prompt, không cần khởi tạo.

## Phase 2: Foundational

Không có — `agentSystemPrompt` đã độc lập; các user story dưới đây sửa **cùng một file** `src/agent/prompt.ts` nên [P] chỉ dùng cho **task test** và **task docs**.

---

## Phase 3: US1 — Agent biết dùng tool mới (Priority: P1) 🎯 MVP

**Goal**: `toolGuide` và `ROLE`/`PERMISSIONS` nói rõ **khi nào** dùng `console`, `network`, `resource`, `script`, dạng có điều kiện theo tool đang có.
**Independent Test**: dựng prompt với từng tổ hợp tool; khẳng định bullet xuất hiện/vắng đúng; bullet `script` nêu "always asks".

- [x] T001 [US1] Trong `src/agent/prompt.ts`, thêm bullet có điều kiện `console` và `network` vào `toolGuide`: dùng để **chẩn đoán khi một thao tác đã gửi mà trang không phản ứng**, đọc **trước khi lặp lại**; `network` để thấy vì sao request thất bại.
- [x] T002 [P] [US1] Trong `src/agent/prompt.ts`, thêm bullet có điều kiện `resource` vào `toolGuide`: liệt kê tài nguyên của trang hoặc đọc nội dung một tài nguyên theo địa chỉ.
- [x] T003 [P] [US1] Trong `src/agent/prompt.ts`, thêm bullet có điều kiện `script` vào `toolGuide`: chạy JS cho việc tool DOM không làm được; **mỗi lần chạy đều hỏi người dùng, mọi chế độ, không "always allow"**.
- [x] T004 [US1] Trong `src/agent/prompt.ts`, thêm 1 bullet vào `ROLE` (mục "How to work"): khi thao tác không có hiệu quả mong đợi, đọc `console`/`network` **trước khi lặp lại** (lặp click có thể lặp tác dụng); và cân nhắc `script` khi tool DOM không đủ (luôn xác nhận).
- [x] T005 [US1] Trong `src/agent/prompt.ts`, thêm 1 câu vào `PERMISSIONS`: chạy page script luôn là bước người dùng xác nhận, mọi chế độ và mọi site, không "always allow". **Không** đổi `CONTRACT` hay `## Language`.
- [x] T006 [US1] Thêm test trong `src/agent/__tests__/request.test.ts`: bullet `console`/`network`/`resource`/`script` **xuất hiện** khi tool có trong `tools` và **vắng** khi thiếu; bullet `script` nêu "ask"/"always"; `CONTRACT` vẫn có nguyên văn.

## Phase 4: US2 — Mục Skills chỉ hiện khi có skill (Priority: P1)

**Goal**: giữ hành vi đã có (mục `## Skills` vắng khi không có skill model-nạp) và khóa nó bằng test.
**Independent Test**: prompt vắng `## Skills` khi không có summary; có khi có summary.

- [x] T007 [US2] Xác nhận `## Skills` vắng khi không có skill và hiện khi có (đã có ở 005); bổ sung khẳng định còn thiếu trong `src/agent/__tests__/skills.test.ts` (không viết lại `skillsSection`).
- [x] T008 [US2] Trong `src/agent/prompt.ts`, giữ nguyên cách gọi `skillsSection` có điều kiện; chỉ chỉnh nếu T007 phát hiện sai lệch.

## Phase 5: US3 — Prompt có hạn mức (Priority: P2)

**Goal**: khóa trần độ dài và bảo đảm phần bị cắt được nêu rõ.
**Independent Test**: đo độ dài base và đầy đủ; khẳng định ≤ trần; phần Skills bị cắt vẫn nêu rõ.

- [x] T009 [US3] Thêm test hạn mức trong `src/agent/__tests__/request.test.ts` (data-model `plan §4`): base (`ROLE`+`CONTRACT`+`PERMISSIONS`+`toolGuide` mọi tool) ≤ **6.000** ký tự; prompt đầy đủ (Skills tối đa + custom 1.500) ≤ **15.000** ký tự; fixture dựng đúng cấu hình Skills tối đa (20 skill, tên 64 ký tự, mô tả 200, site scope đưa summary tới `SUMMARY_CHARS_MAX`).
- [x] T010 [US3] Khẳng định khi summary Skills bị cắt/lược thì có nêu rõ (`omitted`/`truncated`), không lược ngầm (đã có ở `skillsSection`; thêm test nếu thiếu).

## Edge Cases

- [x] T011 `src/agent/__tests__/request.test.ts`: prompt **không** nhắc `point`/`screenshot` khi chúng không có trong `tools` (model không vision; bullet điều kiện không tham chiếu tool vắng). `## Language` giữ nguyên.

## Phase 6: Polish & Docs

- [x] T012 [P] Cập nhật `docs/features/agent-and-side-panel.md`: mô tả ngắn hướng dẫn tool/skill (console/network để chẩn đoán khi thao tác không hiệu quả; script luôn hỏi).
- [x] T015 [P] Khẳng định FR-008: thay đổi này không thêm chuỗi UI ⇒ **không** file nào dưới `src/ui/locales/**` (`en`, `zh_CN`, `zh_TW`) thay đổi trong diff.
- [x] T013 Chạy `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`; tất cả đạt.
- [ ] T014 (tay, không CI) Kiểm SC-001: kịch bản "gửi mà trang không phản ứng" — mục tiêu **≥ 4/5** lần agent đọc `console`/`network` trước khi lặp lại thao tác. Ghi kết quả vào run record; nếu không đạt, chỉnh `ROLE`/`toolGuide` rồi lặp.

## Dependencies & Execution Order

- T001–T005 sửa **cùng** `src/agent/prompt.ts` ⇒ chạy tuần tự (không [P] giữa chúng); T002/T003 có [P] nhưng vẫn cùng file — coi như tuần tự trên thực tế.
- T006–T011 (test) phụ thuộc T001–T005.
- T012 (docs) độc lập. T013 chạy sau tất cả. T014 chạy tay sau T013.
- MVP = US1 (T001–T006): có nó thì agent đã biết dùng tool mới.

## Notes

- Một file nguồn duy nhất (`prompt.ts`) nên [P] chỉ thật sự song song giữa **test** và **docs**.
- Prompt gửi model giữ **tiếng Anh**; không thêm chuỗi UI ⇒ không sửa locale.
- Không đổi bất biến `AGENTS.md`.
