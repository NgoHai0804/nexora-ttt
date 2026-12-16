---

description: "Task list for bỏ nhóm tab, một hội thoại dùng chung cho mọi tab"

---

# Tasks: Bỏ nhóm tab, một hội thoại dùng chung cho mọi tab

**Input**: Design documents from `/specs/003-all-tabs-single-chat/`

**Prerequisites**: `plan.md` (required), `spec.md` (required — US1–US4), bảng chia PR trong `plan.md`

**Bối cảnh (từ phỏng vấn)**: bỏ hoàn toàn tab group; agent điều khiển **mọi tab http/https, mọi cửa sổ** (tôn trọng site bị chặn, có nút bỏ điều khiển); **một hội thoại dùng chung**; panel **mở/đóng đồng bộ mọi tab**, không tự mở; viền cam **chỉ ở tab đang thao tác** + **nút switch** + **công tắc tự động switch** (nhớ giữa phiên); bỏ `@`; giữ lịch sử; **không thêm dependency**.

**Tests**: Không TDD đầy đủ. Thêm unit test cho phần thuần (lọc phạm vi, opt-out, `autoSwitch`, catalogue parity); phần cần trình duyệt kiểm bằng `pnpm autorun` ở Polish và cập nhật các check/scenario cũ.

**Organization**: Nhóm theo user story (US1–US4) để làm và kiểm độc lập. `[P]` = tệp khác nhau, không phụ thuộc. `[PR]` = PR dự kiến (bảng trong `plan.md`).

## Trạng thái (2026-12-16)

- Đã hoàn tất **40/43** task. Cổng chất lượng đạt: `prettier --check`, `eslint`, `tsc --noEmit`, `vitest` (**960 đạt**, 6 skip), `wxt build`.
- Còn lại (không làm được trong môi trường này): **T023** (không tách được khỏi trình duyệt), **T042** (`pnpm autorun`, cần Chrome for Testing), **T043** (kiểm thủ công trên Chrome).
- Lưu ý đã biết: `chrome.sidePanel.open()` chỉ gọi được trong cử chỉ người dùng, nên tự động switch có thể chỉ focus tab mà không mở được panel; "đóng panel đồng bộ" đã có `closePanels()` nhưng chưa gắn nút trong UI (nút X của Chrome không chặn được).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Chạy song song được (khác tệp, không phụ thuộc)
- **[Story]**: User story (US1…US4)
- **[PR]**: PR dự kiến

## Path Conventions

- Chạm: `src/extension/`, `src/ui/`, `src/side-panel/`, `src/store/`, `src/background/{checks,scenarios}/`, `wxt.config.ts`, `docs/`, `AGENTS.md`.
- **Không** chạm `src/browser-control/` (bất biến giữ nguyên); `src/llm/` không đổi.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Lập bản đồ chỗ cần sửa và chốt cách dùng API.

- [x] T001 [P] Grep toàn repo `tabGroups`, `groupId`, `tabs.group`, `tabs.ungroup`, `tabs.move`, `share-tab`, `unshare-tab`, `ownerRunning`, `scope.`, `.group` — lập danh sách chỗ phải bỏ/đổi (nguồn cho PR-A/PR-E)
- [x] T002 Chốt cách dùng `chrome.sidePanel`: `default_path` trong manifest để panel sẵn sàng mọi tab; `open({ tabId })` trong cử chỉ; đóng bằng `setOptions({ enabled: false })` toàn cục; ghi lại (kể cả giới hạn cử chỉ) vào `plan.md` nếu cần
- [x] T003 [P] Chốt dạng khoá cài đặt mới (`autoSwitch`, mặc định `true`) và chỗ lưu (`storage.local` qua `settingsStorage`) + khoá `storage.session` cho tập tab bỏ điều khiển

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Mô hình "một phạm vi, một hội thoại, không nhóm". **Chặn** mọi US.

**⚠️ CRITICAL**: Không bắt đầu US nào cho tới khi xong phase này.

- [x] T004 [PR-A] [US1] `src/extension/bindings.ts`: thay `TabScope` bằng `ControlScope` — bỏ `groups`, `#group`, `#groupChanged`, `colorOf`, mọi lời gọi `tabs.group/ungroup/move`, `tabGroups.update`; phạm vi = `chrome.tabs.query({})` lọc http/https, **trừ** site bị chặn, **trừ** tab trong tập `excluded` (`storage.session`); giữ `origin` cho tab nếu panel còn cần
- [x] T005 [PR-A] [US1] `ControlScope`: API cho UI — danh sách trang trong phạm vi, bỏ/bật điều khiển một tab, `conversationOf`/`tabsOf` trả về phạm vi dùng chung; bỏ tham chiếu `groupId`
- [x] T006 [PR-A] [US1] `ControlScope.status()`: chỉ còn badge trên tab (bỏ đặt tên/màu nhóm)
- [x] T007 [PR-A] [US2] `src/extension/run-manager.ts`: giữ **một hội thoại đang sống** (`liveConversationId`); `#subscribe` luôn trả hội thoại dùng chung (trừ khi đang xem hội thoại cũ từ Recent tasks); `#send` gắn vào hội thoại dùng chung
- [x] T008 [PR-A] [US2] `run-manager.ts`: bỏ nhánh `ownerRunning`, `#takeUp`, `release` theo nhóm, di chuyển tab theo nhóm khi `open` từ Recent tasks (`new-chat`/`unshare-tab` theo nhóm) — thay bằng hành vi dùng chung
- [x] T009 [P] [PR-A] [US4] `src/ui/protocol.ts`: đơn giản hóa — `ScopeTab` giữ (không còn nhóm), bỏ ngữ nghĩa nhóm của `share-tab`/`unshare-tab`, giữ/đổi `tabs`/`bound` cho mô hình mới
- [x] T010 [P] [PR-A] [US4] `src/ui/manifest-permissions.ts`: **bỏ `tabGroups`**; sửa comment (5 → 4 optional còn 3 → cập nhật số đúng thực tế); cập nhật comment quyền ở `wxt.config.ts`
- [x] T011 [PR-A] [US1] `src/extension/agent-session.ts`: `onTabJoined`/`reveal` không còn theo nhóm; session chia sẻ **mọi** tab trong phạm vi
- [x] T012 [PR-A] [US2] `src/store/types.ts`: cập nhật chú thích `Conversation.tabs` / `RunRecord.tabs` thành "tab lúc chạy" (không đổi lược đồ dữ liệu)
- [x] T013 [PR-A] Type-check sau đổi mô hình: `pnpm type-check` (cho phép lỗi tạm ở các chỗ US chưa sửa, ghi lại)

**Checkpoint**: Mô hình một phạm vi + một hội thoại + không nhóm biên dịch được; US có thể bắt đầu.

---

## Phase 3: User Story 1 - Agent điều khiển mọi tab, không còn nhóm (Priority: P1) 🎯 MVP

**Goal**: Mọi tab http/https (mọi cửa sổ) bị điều khiển mà không cần chia sẻ; site bị chặn và tab bỏ điều khiển bị loại; không tạo nhóm nào.

**Independent Test**: Mở nhiều tab ở hai cửa sổ, giao việc; agent đọc/điền ở tab bất kỳ không cần chia sẻ; không có tab group nào do extension tạo.

- [x] T014 [P] [PR-A] [US1] Unit test lọc phạm vi trong `src/extension/__tests__/`: http/https, bỏ `chrome://`/trang extension/DevTools, tôn trọng site bị chặn, áp `excluded`
- [x] T015 [P] [PR-E] [US1] `src/background/scenarios/set-i.ts`: cập nhật `I-outside-group` → mọi tab đều được điều khiển; tab bị chặn bị từ chối rõ lý do
- [x] T016 [PR-E] [US1] `src/background/checks/panel-tabs.ts`: bỏ khẳng định nhóm (`groupId`/`tabGroups.get`); kiểm danh sách phạm vi, tab agent mở vào phạm vi ngay, opt-out
- [x] T017 [PR-E] [US1] Thêm/đổi một kiểm chứng minh agent thao tác được ở tab thuộc **cửa sổ khác** (mọi cửa sổ)

**Checkpoint**: US1 kiểm độc lập được (phạm vi đúng, không nhóm).

---

## Phase 4: User Story 2 - Một hội thoại dùng chung, panel đồng nhất (Priority: P1)

**Goal**: Panel ở mọi tab hiển thị cùng hội thoại/lịch sử; **mở/đóng panel đồng bộ mọi tab**; đóng không kết thúc hội thoại.

**Independent Test**: Mở panel tab A, gửi tin; mở panel tab B thấy đúng tin đó; đóng ở B thì A cũng đóng; mở lại tiếp tục; agent đang chạy vẫn chạy.

- [x] T018 [PR-B] [US2] `wxt.config.ts`: đặt `side_panel.default_path = 'sidepanel.html'` (bỏ `delete side_panel`) để panel sẵn sàng trên mọi tab
- [x] T019 [PR-B] [US2] `src/extension/panel.ts`: mở panel bằng `chrome.sidePanel.open({ tabId })` trong cử chỉ; bật toàn cục `setOptions({ enabled: true })`; **đóng đồng bộ**: `setOptions({ enabled: false })` toàn cục; chọn cách "mở lại" rõ ràng; xử lý kịch bản Chrome chặn bằng degrade loudly
- [x] T020 [PR-B] [US2] Bỏ enable panel theo từng tab: cập nhật `src/extension/selection.ts`, `src/options/Welcome.tsx`, `src/extension/notify.ts`, `src/side-panel/App.tsx#showTab` cho mô hình toàn cục
- [x] T021 [PR-B] [US2] `src/extension/run-manager.ts` + `src/side-panel/App.tsx`: panel ở tab bất kỳ luôn hiển thị hội thoại dùng chung (bỏ phụ thuộc "tab của hội thoại"); giữ New chat = đặt lại, đẩy hội thoại cũ vào lịch sử
- [x] T022 [P] [PR-E] [US2] `src/background/checks/panel-history.ts` + `panel-move-tab.ts`: cập nhật khỏi ngữ nghĩa nhóm ("tab, nhóm và panel của nó"), kiểm đóng/mở đồng bộ và panel chung
- [ ] T023 [P] [PR-B] [US2] Unit test: đóng/mở đồng bộ + hội thoại không kết thúc khi đóng (phần thuần, nếu tách được khỏi trình duyệt) — **không tách được khỏi trình duyệt** (`chrome.sidePanel`); hành vi "đóng panel không kết thúc hội thoại" do `pnpm autorun` (`panel-history`, `panel-move-tab`) phủ

**Checkpoint**: US2 kiểm độc lập được (một hội thoại, panel chung).

---

## Phase 5: User Story 3 - Viền cam, nút switch, tự động switch (Priority: P1)

**Goal**: Viền cam **chỉ ở tab agent đang thao tác**; panel có **nút switch** mỗi dòng, **nút bỏ điều khiển**, **công tắc tự động switch** (tự focus tab + cửa sổ + cố mở panel); dòng đang thao tác nổi bật; **bỏ `@`**.

**Independent Test**: Giao việc qua nhiều tab: đúng tab đang thao tác có viền cam và được đánh dấu; nút switch đưa tab/cửa sổ lên trước; bật autoSwitch thì trình duyệt tự focus tab đó; tắt thì không đổi tab.

- [x] T024 [PR-C] [US3] `src/extension/border.ts`: viền cam **chỉ ở tab đang thao tác** — thêm tín hiệu acting (đặt glow ở tab đó, tắt ở tab khác) thay vì glow mọi tab của hội thoại
- [x] T025 [PR-C] [US3] `src/extension/agent-session.ts` + `run-manager.ts`: phát tín hiệu acting (từ `beforePress`, cue `tabs`, screenshot) cho border **và** cho auto-switch
- [x] T026 [P] [PR-C] [US3] `src/store/settings.ts`: thêm `autoSwitch` (mặc định `true`) + khoá lưu; hiển thị/đọc trong panel
- [x] T027 [PR-C] [US3] Auto-switch: khi bật, focus **tab + cửa sổ** (`tabs.update` + `windows.update`) và **cố mở** panel ở cửa sổ đó; khi Chrome chặn (ngoài cử chỉ) → degrade loudly, vẫn focus; định nghĩa lại `watching`/`reveal` cho mô hình mọi-tab
- [x] T028 [P] [PR-D] [US3] `src/side-panel/ControlledPages.tsx`: mỗi dòng có **nút switch** (chuyển tab), **nút bỏ điều khiển** (opt-out/bật lại), trạng thái **đang thao tác** nổi bật; cập nhật theo tab mở/đóng/điều hướng + tín hiệu acting
- [x] T029 [P] [PR-D] [US3] Công tắc **tự động switch** trong panel (`src/side-panel/App.tsx`/`ControlledPages.tsx`), ghi vào settings (nhớ giữa phiên)
- [x] T030 [P] [PR-D] [US3] Bỏ `@`: xoá `TabPicker` khỏi `src/side-panel/TabBar.tsx` và `App.tsx`; bỏ xử lý `@` trong `src/side-panel/Composer.tsx`; giữ chip trích dẫn nếu còn
- [x] T031 [P] [PR-D] [US3] Chuỗi mới ở cả 3 catalogue (`src/ui/locales/{en,zh_CN,zh_TW}.json`): switch, bỏ điều khiển/bật lại, tự động switch, thông báo giới hạn
- [x] T032 [P] [PR-C] [US3] Cập nhật `src/extension/__tests__/border.test.ts` cho hành vi "chỉ tab đang thao tác"
- [x] T033 [PR-E] [US3] Cập nhật `src/background/checks/page-border.ts` cho hành vi mới

**Checkpoint**: US3 kiểm độc lập được (chỉ báo + điều hướng + bỏ `@`).

---

## Phase 6: User Story 4 - Dọn cơ chế cũ vì nhóm (Priority: P2)

**Goal**: Không còn nhánh/thông báo/quyền chỉ tồn tại vì nhóm; `pnpm autorun permission-warnings` không thêm cảnh báo.

- [x] T034 [P] [PR-E] [US4] `grep` xác nhận 0 tham chiếu `tabGroups`/group API/quyền trong mã sản phẩm
- [x] T035 [P] [PR-E] [US4] `src/ui/__tests__/manifest-permissions.test.ts`: cập nhật danh sách (`FOUR` → 3 optional), khớp `src/ui/manifest-permissions.ts`
- [x] T036 [P] [PR-E] [US4] `src/background/checks/optional-permissions.ts` (bỏ phần nhóm) + `upgrade.ts` (bỏ `tabGroups` trong kiểm quyền)
- [x] T037 [P] [PR-E] [US4] `docs/features/agent-and-side-panel.md`, `docs/features/working-indicator.md`: cập nhật mô tả (một panel, mọi tab, viền cam theo tab đang thao tác)

**Checkpoint**: US4 kiểm độc lập được (đã dọn sạch, tài liệu khớp).

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T038 Cập nhật `AGENTS.md` theo mục "Đề xuất cập nhật `AGENTS.md`" trong spec (bỏ "side panel per tab", bỏ tab group khỏi bản phát hành đầu, làm rõ một hội thoại dùng chung, bỏ `tabGroups` khỏi optional)
- [x] T039 [P] Rà `README.md`/`docs/**` có mô tả nhóm tab thì sửa; xác nhận `PRIVACY.md` không đổi (không thêm dữ liệu rời trình duyệt)
- [x] T040 [P] Chạy `pnpm prettier` và sửa định dạng
- [x] T041 Chạy `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` — tất cả đạt
- [ ] T042 Chạy `pnpm autorun` cho các check bị ảnh hưởng (`panel-tabs`, `panel-history`, `panel-move-tab`, `all-windows`, `page-border`, `optional-permissions`) và `pnpm autorun permission-warnings` — bạn tự chạy; ghi kết quả vào `fixtures/.results/` — **chưa chạy**: cần Chrome for Testing (`pnpm install-chrome`), không có trong môi trường này
- [ ] T043 Kiểm thủ công: mọi tab http/https bị điều khiển; viền cam chỉ tab đang thao tác; nút switch/auto-switch/opt-out; đóng panel đồng bộ; bỏ `@`; 3 ngôn ngữ — **chưa làm**: cần Chrome thật

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: không phụ thuộc — bắt đầu ngay
- **Foundational (Phase 2)**: phụ thuộc Setup — **chặn** mọi US
- **US1 (Phase 3)**, **US2 (Phase 4)**: sau Foundational; US1 và US2 phần lớn nằm trong PR-A (Foundational) nên Phase 3–4 chủ yếu là kiểm + PR-B
- **US3 (Phase 5)**: sau Foundational (và sau PR-B nếu mở panel chung xong trước)
- **US4 (Phase 6)** và **Polish (Phase 7)**: sau các US

### User Story Dependencies

- **US1 (P1)**: sau Foundational — độc lập
- **US2 (P1)**: sau Foundational; dùng kết quả US1 (một hội thoại + phạm vi)
- **US3 (P1)**: sau Foundational; tín hiệu acting dùng phạm vi US1; UI panel dùng PR-B nếu xong trước
- **US4 (P2)**: sau US1–US3 (dọn nốt)
- **Thứ tự đề xuất (một người)**: Setup → Foundational (PR-A) → US2 (PR-B) → US3 (PR-C, PR-D) → US1 kiểm (PR-E) → US4 (PR-E) → Polish

### Within Each User Story

- Đổi mô hình/worker trước, UI sau; mỗi story kiểm được độc lập trước khi sang story kế
- Test thuần (lọc phạm vi, opt-out, autoSwitch, catalogue) phải có; check trình duyệt cập nhật ở PR-E

### Parallel Opportunities

- T003, T009, T010 song song (khác tệp)
- T014, T015 song song
- T022, T023 song song
- T028, T029, T030, T031, T032 song song (khác tệp)
- T034, T035, T036, T037 song song
- T039, T040 song song ở Polish

---

## Mapping Phase → PR

| Phase | PR | Nhánh |
|---|---|---|
| 1 Setup, 2 Foundational | PR-A | `003a-scope-single-chat` |
| 3 US1 (kiểm) | PR-A, PR-E | `003a-scope-single-chat`, `003e-checks-docs` |
| 4 US2 | PR-B | `003b-global-panel` |
| 5 US3 | PR-C, PR-D | `003c-acting-indicator`, `003d-panel-ui` |
| 6 US4 | PR-E | `003e-checks-docs` |
| 7 Polish | — | kiểm trước khi phát hành |

---

## Implementation Strategy

### MVP First (Foundational + US1 + US2)

1. Phase 1 Setup → Phase 2 Foundational (phạm vi mọi tab + một hội thoại + không nhóm)
2. Phase 4 US2 (panel toàn cục, mở/đóng đồng bộ)
3. **STOP & VALIDATE**: giao việc trên nhiều tab/cửa sổ; panel mọi tab chung một hội thoại; không còn nhóm tab nào — đây là MVP đúng yêu cầu cốt lõi

### Incremental Delivery

1. Foundational → mô hình mới (không nhóm, mọi tab, một hội thoại)
2. US2 → panel toàn cục (MVP)
3. US3 → viền cam theo tab đang thao tác + switch + auto-switch; bỏ `@`
4. US1/US4 → kiểm + dọn sạch quyền/nhánh cũ
5. Polish → chất lượng, `autorun`, `AGENTS.md`, tài liệu

Mỗi PR theo `CONTRIBUTING.md` là **một thay đổi**; PR-A là nền, các PR sau phụ thuộc nó.

---

## Notes

- `[P]` = khác tệp, không phụ thuộc
- **Không** chạm `src/browser-control/`; bất biến lớp giữ nguyên
- Bỏ `tabGroups` phải cập nhật **đồng thời** manifest, comment, checks, test — tránh trạng thái nửa vời
- Mọi chuỗi mới phải có ở cả 3 catalogue; `src/ui/__tests__/catalogues.test.ts` phải đạt
- Không thêm dependency
- Việc mở panel ngoài cử chỉ người dùng bị Chrome chặn → **degrade loudly**, không coi là lỗi cứng
- Commit sau mỗi task/nhóm logic; dừng ở mỗi checkpoint để kiểm story độc lập
- Tránh: giữ nhánh chết của nhóm, quên đổi check/test cũ (đỏ), hoặc để `AGENTS.md` mô tả sai mô hình mới
