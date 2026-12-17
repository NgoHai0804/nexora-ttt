# Tasks: Tiếng Việt, cỡ chữ, và sửa lỗi giao diện panel/cài đặt

**Feature**: `specs/010-ui-vietnamese-fixes` · **Plan**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md)

**Tests**: có (unit bắt buộc — SC-008: catalogue, kit, storage, screenshot state).
**Phạm vi**: lớp giao diện — `src/ui/**`, `src/side-panel/**`, `src/options/**`, `src/store/settings.ts`, một dòng trạng thái ở `src/extension/run-manager.ts`. **Không** đụng `src/browser-control/**`, `src/agent/**`, `src/llm/**`, manifest/quyền, schema lưu trữ.

## Phase 1: Setup

- [ ] T001 [US1] Tạo `src/ui/locales/vi.json` **đủ 535 khoá** như `src/ui/locales/en.json`, giữ đúng placeholder `{...}`; các chuỗi giống hệt tiếng Anh để nguyên.
- [ ] T002 [P] [US1] Trong `src/store/settings.ts`, thêm `'vi'` vào `UiLanguage`; thêm `fontSize: number` (px cỡ gốc), `FONT_SIZE_DEFAULT = 11`/`MIN`/`MAX` (8..20), `clampFontSize()`, `DEFAULT_SETTINGS.fontSize = 11`. Cập nhật doc-comment.
- [ ] T003 [P] [US6] Tạo `src/ui/kit/Dropdown.tsx` theo plan §1.F.22 (nút + `role="menu"`/`menuitemradio`, ↑/↓/Home/End, Escape trả focus, Tab rời, đóng khi bấm ngoài, mở lên khi thiếu chỗ, `renderItem`, `footer`).
- [ ] T004 [P] [US6] Tạo `src/ui/kit/ComboBox.tsx` theo plan §1.F.23 (input `role="combobox"` + `role="listbox"`/`option`, lọc khi gõ, cho giá trị tự do, phát `onChange`).

## Phase 2: Foundational

- [ ] T005 [US6] Xuất `Dropdown`/`ComboBox` ở `src/ui/kit/index.ts` và `src/ui/components.tsx`.
- [ ] T006 [US1] Trong `src/ui/theme.ts`, thêm `applyFont(px)` (đặt `document.documentElement.style.fontSize = '<n>px'`, kẹp qua `clampFontSize`); gương vào `localStorage` khoá `nexora.font`. Thêm phần đọc/áp số px vào `public/theme-init.js` cạnh theme.
  **Phụ thuộc**: T002.

## Phase 3: US1 — Tiếng Việt và cỡ chữ (Priority: P1) 🎯 MVP

**Goal**: chọn Tiếng Việt dùng ngay; có điều khiển cỡ chữ (số px, mặc định 11).
**Independent Test**: `catalogues.test.ts` đạt với `vi`; đổi ngôn ngữ đổi tức thì; đổi cỡ chữ đổi tức thì và giữ sau khi mở lại.

- [ ] T007 [US1] Trong `src/ui/i18n.ts`: thêm `'vi'` vào `Language`; `LOADERS.vi`; `browserLanguage` trả `'vi'` khi tag bắt đầu `vi`; `resolveLanguage` nhận `'vi'`.
- [ ] T008 [US1] Trong `src/ui/language.tsx`: thêm `vi: 'Tiếng Việt'` vào `LANGUAGE_NAMES`; thêm `{ value: 'Vietnamese', name: 'Tiếng Việt' }` vào `RESPONSE_LANGUAGES`.
- [ ] T009 [P] [US1] Trong `src/extension/analytics-payload.ts`, thêm `'vi'` vào `LANGUAGES`.
- [ ] T010 [US1] Trong `src/options/GeneralSection.tsx`, thêm `SettingsRow` "Cỡ chữ" ở thẻ Appearance: nút `−` / **số px** (mặc định 11) / nút `+`, kẹp 8..20; đổi ⇒ `settingsStorage.set` + `applyFont` ngay. **Phụ thuộc**: T006.
- [ ] T011 [US1] Áp `applyFont` khi tải ở các bề mặt: `src/side-panel/index.tsx`, `src/options/index.tsx`, welcome, permission (cùng chỗ gọi `applyTheme`).
- [ ] T012 [US1] Đổi cỡ px cố định sang rem để scale đồng nhất: `Composer.tsx` `text-[15px]→text-[0.9375rem]`, `App.tsx` `text-[24px]→text-[1.5rem]`, `ControlledPages.tsx` `text-[11px]→text-[0.6875rem]`; rà các cỡ px còn lại trong `src/ui/**`, `src/side-panel/**`, `src/options/**`.
- [ ] T013 [US1] Thêm nhãn UI mới (cỡ chữ) vào **cả bốn** catalogue `en`/`zh_CN`/`zh_TW`/`vi`.
- [ ] T014 [P] [US1] Mở rộng `src/ui/__tests__/catalogues.test.ts`: thêm `vi` vào `catalogues`; khẳng định `vi` đủ khoá/placeholder; `browserLanguage('vi-VN')==='vi'`; `setLanguage('vi')` cho một chuỗi Việt đã biết.
- [ ] T015 [P] [US1] `src/extension/__tests__/analytics-payload.test.ts`: `LANGUAGES` gồm `'vi'`.
- [ ] T016 [P] [US1] `src/side-panel/__tests__/message-time.test.ts`: thêm khẳng định cho `'vi'`.
- [ ] T017 [US1] `src/store/__tests__/storage.test.ts`: `mergeSettings` giữ `fontSize` mặc định `11`; giá trị cũ kiểu bậc/ngoài khoảng về mặc định/kẹp; `'vi'` là `UiLanguage` hợp lệ.

## Phase 4: US2 — Chụp màn hình đúng tab, không gửi ngay (Priority: P1)

**Goal**: chụp đúng tab đang xem; ảnh thành chip đính kèm; lỗi không dính.
**Independent Test**: chụp ở tab thường → chip, không tự gửi; gõ chữ + Gửi → tin nhắn có ảnh; đổi tab → không còn lỗi cũ.

- [ ] T018 [US2] `src/side-panel/App.tsx` `onScreenshot`: lấy tab hiện tại bằng `chrome.tabs.query({ active:true, currentWindow:true })` (fallback `client.tabId`) rồi gửi `screenshot-tab` với `tabId` đó.
- [ ] T019 [US2] `src/side-panel/Composer.tsx`: **bỏ** `useEffect` tự gửi theo `shot` (`:423`); giữ `shot` chỉ cho hiệu ứng `nb-shot`.
- [ ] T020 [US2] `src/side-panel/App.tsx`: xoá lỗi chụp cũ trước khi gửi lệnh chụp; `src/side-panel/state.ts`: xoá `error` khi nhận `attached`.
- [ ] T021 [P] [US2] `src/extension/run-manager.ts` `#screenshotTab`: bảo đảm thông báo lỗi là **tạm** (nếu cần) — không để lỗi chụp vào trạng thái bền.
- [ ] T022 [US2] Test: thêm test cho `Composer` rằng ảnh về **không** gọi `onSend`; và test reducer `state.ts` rằng `attached` xoá `error`.

## Phase 5: US3 — Bật/tắt trang theo dõi khi chưa có tin nhắn (Priority: P1)

**Goal**: chưa chat vẫn loại/lấy lại được trang.
**Independent Test**: chưa chat, khung "Các trang" có nút và hoạt động.

- [ ] T023 [US3] `src/side-panel/App.tsx`: **luôn** truyền `onExclude`/`onInclude`, gửi `conversationId: state.conversationId ?? ''`.
- [ ] T024 [US3] Bảo đảm `state.tabs` có trước hội thoại: gửi `sync-tabs` khi panel tải nếu `snapshot` không kèm `tabs`.
- [ ] T025 [P] [US3] `src/extension/__tests__/bindings.test.ts`: `remove('', id)` và `include(id)` đúng khi chưa có `live`.
- [ ] T026 [P] [US3] `src/side-panel/__tests__/controlled-pages.test.tsx`: giữ test hiện có; thêm khẳng định nút exclude hiện khi có `onExclude` và không cần hội thoại.

## Phase 6: US4 — Nhớ đúng tab đang làm việc (Priority: P1)

**Goal**: nhớ tab làm việc cuối; chỉ switch khi tab đổi; qua worker restart không switch lại.
**Independent Test**: agent ở cùng tab ⇒ đúng 1 lần switch; restart ⇒ vẫn nhớ.

- [ ] T027 [US4] `src/extension/run-manager.ts`: ghi tab làm việc vào `chrome.storage.session` (khoá `nexora.workingTab`) trong `#follow`; nạp vào `#lastFollow` lúc `RunManager` khởi động.
- [ ] T028 [US4] `#follow`: nếu tab đã đóng ⇒ bỏ mốc (`chrome.tabs.get` lỗi), không lỗi; chỉ switch khi `#autoSwitch()` bật (giữ FR-015).
- [ ] T029 [US4] `src/side-panel/state.ts`/`App.tsx`: seed `actingTabId` từ giá trị đã lưu khi `snapshot` để khung "Các trang" hiện đúng.
- [ ] T030 [P] [US4] Test `src/extension/__tests__/bindings.test.ts`/một test worker phù hợp: đọc/ghi `nexora.workingTab`; mốc cũ bị bỏ khi tab đóng.

## Phase 7: US5 — Danh sách model ở Cài đặt mở ở chế độ tự thêm (Priority: P2)

**Goal**: control model mặc định và thêm-model mở và liệt kê đủ, kể cả provider custom.
**Independent Test**: provider custom 5 model ⇒ danh sách đủ 5; combo thêm-model hiện danh sách.

- [ ] T031 [US5] `src/options/ProvidersSection.tsx`: thay `<select>` model mặc định (`:165`) bằng `Dropdown` liệt kê đủ model đã cấu hình (giữ việc bỏ `noToolCalling`); giữ nhãn `aria-label`, `data-*` cần cho check.
- [ ] T032 [US5] `src/options/ProvidersSection.tsx`: thay `<datalist>` thêm model (`:628`) bằng `ComboBox` nạp từ `listed` (cho tên tự do).
- [ ] T033 [P] [US5] Test: control model mặc định liệt kê đủ model đã cấu hình (dùng dữ liệu nhiều model, gồm provider custom).

## Phase 8: US6 — Component Dropdown và ComboBox dùng chung (Priority: P2)

**Goal**: hai component dùng chung; các menu/select hiện có kế thừa, hành vi không đổi.
**Independent Test**: test kit Dropdown/ComboBox đạt; test ModeMenu/ModelMenu/ChoiceMenu hiện có vẫn đạt.

- [ ] T034 [US6] `src/ui/mode-menu.tsx` → dùng `Dropdown` (giữ item hai dòng, dấu chọn, màu auto, mở lên/xuống theo `size`).
- [ ] T035 [US6] `src/side-panel/ModelMenu.tsx` → dùng `Dropdown` cho danh sách model, hàng effort làm `footer`; giữ `effortRow` và các `data-*`.
- [ ] T036 [US6] `ChoiceMenu` (trong `ProvidersSection.tsx`) → dùng `Dropdown` (giữ mở-lên-khi-thiếu-chỗ).
- [ ] T037 [P] [US6] `src/ui/kit/__tests__/kit.test.tsx`: test Dropdown (mở/đóng, `menuitemradio`, chọn phát `onChange`, Escape trả focus, bấm ngoài đóng) và ComboBox (lọc, chọn, giá trị tự do); render server không lỗi.

## Edge Cases

- [ ] T038 [US1] `vi.json`: không tự rút gọn khoá; chuỗi giống tiếng Anh (tên sản phẩm/phím tắt) thêm vào `SAME_IN_EVERY_LANGUAGE` khi đúng; test khẳng định 0 thiếu/0 thừa/đúng placeholder.
- [ ] T039 [US1] Cỡ chữ: 8px vẫn đọc được, 20px không phá layout panel hẹp; đổi cỡ không cần tải lại.
- [ ] T040 [US2] Chụp: tab agent đang chạy vẫn báo như cũ và không chụp; Esc không gửi gì; ảnh chờ chung giới hạn số tệp.
- [ ] T041 [US4] Auto-switch tắt ⇒ vẫn nhớ tab nhưng **không** switch; tab làm việc cuối đã đóng ⇒ bỏ mốc, không lỗi.
- [ ] T042 [US5] Provider **không** cần key (Ollama/LM Studio) và provider custom đều liệt kê được; không có model ⇒ control cho biết chưa có model.
- [ ] T043 [US3] Loại **tất cả** tab ⇒ khung cho biết không còn trang; trạng thái loại áp cho hội thoại đầu tiên.

## Phase 9: Polish & Docs

- [ ] T044 [P] Cập nhật `docs/features/interface-languages.md`: **bốn** ngôn ngữ (thêm Tiếng Việt); cập nhật `AGENTS.md` nơi nói "ba ngôn ngữ" nếu có (chỉ số đếm, **không** đổi bất biến).
- [ ] T045 [P] Rà và xác nhận **không** thay đổi `src/browser-control/**`, `src/agent/**`, `src/llm/**`, manifest/quyền, schema lưu trữ.
- [ ] T046 Chạy `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`; tất cả đạt.
- [ ] T047 (tay, không CI) Chạy `pnpm autorun languages,panel-screenshot-tab,panel-tabs,appearance,model-picker`; ghi kết quả vào run record; nếu không đạt, chỉnh rồi lặp.

## Dependencies & Execution Order

- T002 → T006 → T010/T011 (cỡ chữ). T007–T009 song song (ngôn ngữ); T014–T018 (test ngôn ngữ/storage) phụ thuộc T001/T007–T009.
- T003/T004 → T005 (kit) → T034/T035/T036 (kế thừa) → T031/T032 (Cài đặt dùng kit).
- US2 (T018–T022), US3 (T023–T026), US4 (T027–T030) độc lập nhau và độc lập kit.
- T046 chạy sau tất cả; T047 chạy tay sau T046.
- **MVP**: US1 (T001, T002, T006–T017) — đã có tiếng Việt + cỡ chữ.

## Notes

- `src/side-panel/**` và `src/options/**` **không** import `src/agent/**`/`src/extension/**`; chỉ protocol.
- Prompt gửi model giữ **tiếng Anh**; chỉ chuỗi UI cần bốn catalogue.
- Không thêm phụ thuộc npm; chỉ React/Tailwind/icon sẵn có.
- Giữ **đúng** `role`/`data-*`/hành vi phím của menu cũ khi kế thừa component, để test a11y hiện có không đổi.
