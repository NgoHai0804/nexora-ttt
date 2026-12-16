---

description: "Task list for UI improvement (Nexora)"

---

# Tasks: Cải thiện giao diện (Nexora)

**Input**: Design documents from `/specs/002-ui-improvement/`

**Prerequisites**: `plan.md` (required), `spec.md` (required — US1–US7)

**Bối cảnh (từ phỏng vấn)**: chuẩn bị **phát hành bản thương hiệu riêng** cho **người dùng cuối**; "xong" = **sạch nhận diện + dùng được + không lỗi**; ràng buộc chính là **thời gian của một người làm** → chia PR nhỏ, làm hết không hoãn.

**Tests**: Không theo TDD đầy đủ (spec không yêu cầu test-first). Có thêm unit test cho phần logic/không cần trình duyệt (khung trang, token, catalogue parity); phần cần trình duyệt kiểm bằng `pnpm autorun` ở giai đoạn Polish.

**Organization**: Nhóm theo user story (US1–US7) để làm và kiểm độc lập. `[P]` = tệp khác nhau, không phụ thuộc.

## Trạng thái thực hiện

**Đã xong**: Setup/Foundational (token cam `#D97757` + `@font-face` Inter + preload + motion token); US1 (đổi tên "Nexora" ở 3 catalogue + `_locales` + HTML + prompt/export/notify/bindings; đổi định danh `nb.*`→`nexora.*` và DB `nanobrowser`→`nexora`; xoá `public/brand/*`; logo/mark từ chữ + SVG; icon toolbar mới); bỏ link ngoài (xoá `src/ui/links.ts`, header/Help/About, starter "star"); US2 (kit ở `src/ui/kit` + `components.tsx` re-export + `SettingsCard` dùng `Card` + panel `IconButton` dùng chung + test kit); US3 (Inter cho toàn UI, bỏ serif); US4 (khung "Trang đang điều khiển" thu gọn, bấm chuyển tab, gợi ý `@`); US5 một phần (`EmptyState` cho Shortcuts + Providers, "Đã lưu" ở header Cài đặt, thẻ/tiêu đề dùng kit); US6 (`.nb-enter`/`.nb-pop` cho popover/notice/card + `active:scale` nút Gửi/Stop + chevron xoay); US7 (nét icon 1.5px + icon mới camera/info/alert/globe/chevron).

**Đổi theo yêu cầu người dùng**: (1) **xoá thẻ đánh giá** — bỏ `src/side-panel/RatingCard.tsx`, `src/store/rating.ts`, test, khoá `rating.*` ở 3 ngôn ngữ, và phần đếm run trong `run-manager.ts` (đây là lệch có chủ đích so với phạm vi trong `AGENTS.md`); (2) **đổi nốt định danh nội bộ** — world `nanobrowser-probe`→`nexora-probe`, DOM `__nanobrowserBorder`/`data-nanobrowser-border`→`__nexoraBorder`/`data-nexora-border`, khoá `metadata.nanobrowser`→`metadata.nexora` trong SKILL.md (+ test + check).

**Còn lại**: (1) chưa migrate *mọi* màn hình sang kit — `ModeMenu`/`ModelMenu`/menu composer còn inline; (2) các kiểm cần trình duyệt — T030 (dấu tiếng Việt), T031 (cỡ chữ lớn), T043 (nhảy bố cục khi stream) và chạy `pnpm autorun` (T048) — môi trường này không có Chrome for Testing.

**Cổng chất lượng**: `prettier --check`, `lint`, `type-check`, `test` (945 đạt), `build` — đều đạt.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Chạy song song được (khác tệp, không phụ thuộc)
- **[Story]**: User story tương ứng (US1…US7)
- **[PR]**: PR dự kiến (theo bảng chia PR trong `plan.md`)

## Path Conventions

- Thay đổi khu trú: `src/ui/`, `src/side-panel/`, `src/options/`, `entrypoints/*/index.html`, `public/`, `tailwind.config.ts`.
- **Không** chạm `src/browser-control/`, `src/llm/`; `src/agent/` chỉ đổi chuỗi thương hiệu người dùng thấy; `src/store/` chỉ đổi **định danh** (`nb.*`, tên DB) theo US1, không đổi logic nghiệp vụ.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Chuẩn bị tài nguyên và danh sách việc mà mọi thứ khác dựa vào.

- [x] T001 [PR-2] Tạo `public/fonts/` và thêm **bản Inter có sẵn đủ dấu tiếng Việt** — đã thêm `Inter-{Regular,Medium,SemiBold,Bold}.woff2` + `OFL.txt` (không thêm dev tool subset)
- [x] T002 [P] (đã chốt) Bộ icon = **vendor SVG** trong `src/ui/icons.tsx` theo hình học Tabler; **không thêm dependency**
- [x] T003 [P] Grep toàn repo chuỗi `Nanobrowser`/`nanobrowser` **và** định danh `nb.`/tên DB để lập danh sách chỗ đổi (nguồn cho US1)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Token và font là nền cho mọi story. **Chặn** mọi việc US.

**⚠️ CRITICAL**: Không bắt đầu US nào cho tới khi xong phase này.

- [x] T004 [PR-1] [US1] Override token Brand sang cam `#D97757` (Default/Hover/Pressed/Disabled/Light) + token `link` đậm hơn cho chữ nhỏ, ở cả `:root` và `.dark` trong `src/ui/index.css`; kèm comment nêu rõ đây là override có chủ đích
- [x] T005 [P] [PR-1] [US1] Map token trong `tailwind.config.ts` (thêm `nb-brand-hover`, `nb-brand-pressed`, `nb-brand-soft`, `nb-link`; giữ tên cũ nếu cần để không phá)
- [x] T006 [P] [PR-2] [US3] Khai báo `@font-face` Inter (font-display: swap) + đặt `font-sans` = Inter trong `tailwind.config.ts` và `src/ui/index.css`
- [x] T007 [P] [PR-1] [US6] Thêm **motion token** (duration/easing) dạng biến CSS trong `src/ui/index.css`
- [x] T008 [PR-1] [US1] Cập nhật `accent-color` và `::selection` trong `src/ui/index.css` sang token cam
- [x] T009 [PR-2] [US3] Thêm `<link rel="preload">` cho font trong `entrypoints/{sidepanel,options,welcome,permission}/index.html`

**Checkpoint**: Token cam + font đã sẵn sàng; story có thể bắt đầu.

---

## Phase 3: User Story 1 - Nhận diện "Nexora" + màu cam (Priority: P1) 🎯 MVP

**Goal**: Mọi chỗ người dùng thấy đọc "Nexora" và mang tông cam; logo/mark mới.

**Independent Test**: `grep -ri "nanobrowser"` = 0 ngoài lịch sử git; panel/Cài đặt/About/welcome hiện tên mới và màu cam ở light/dark.

- [x] T010 [PR-3] [US1] Đổi chuỗi thương hiệu trong `src/ui/locales/en.json`
- [x] T011 [P] [PR-3] [US1] Đổi chuỗi trong `src/ui/locales/zh_CN.json`
- [x] T012 [P] [PR-3] [US1] Đổi chuỗi trong `src/ui/locales/zh_TW.json`
- [x] T013 [P] [PR-3] [US1] Đổi `extName`/`extDescription`/`actionTitle` trong `public/_locales/{en,zh_CN,zh_TW}/messages.json`
- [x] T014 [PR-3] [US1] Đổi tên trong prompt/export người dùng thấy: `src/agent/prompt.ts`, `src/agent/export.ts`, `src/agent/records.ts`
- [x] T015 [P] [PR-3] [US1] Cập nhật `README.md`, `PRIVACY.md`, `docs/**` sang tên mới (không đổi nội dung chính sách bảo mật)
- [x] T016 [PR-4] [US1] Logo/mark mới: `Logo` = wordmark chữ "Nexora" + `LogoMark` = SVG trong `src/ui/icons.tsx`; icon toolbar sinh mới (`public/icon-128.png`, `icon-32.png`); xoá `public/brand/*` (không dùng ảnh thương hiệu)
- [x] T017 [P] [PR-4] [US1] Thay ảnh nền bằng gradient ấm trong `src/ui/index.css` (`.nb-wave`/`.nb-start`/`.nb-field`); xoá `public/brand/wave.jpg`, `panel-wave.png`
- [x] T018 [PR-4] [US1] Cập nhật branding trong `src/options/AboutSection.tsx` và `src/options/Welcome.tsx`
- [x] T018a [PR-3] [US1] Đổi định danh lưu trữ (sản phẩm mới): tiền tố khoá `chrome.storage` `nb.*`, tên IndexedDB và tên kho trong `src/store/db.ts` cùng mọi nơi tham chiếu — đổi nhất quán, không để lệch khoá
- [x] T019 [US1] Kiểm: `src/ui/__tests__/catalogues.test.ts` đạt; grep xác nhận 0 chuỗi "Nanobrowser" lộ ra

**Checkpoint**: Nhận diện mới hoàn tất, kiểm độc lập được.

---

## Phase 4: User Story 2 - UI kit dùng chung (Priority: P1)

**Goal**: Một bộ component dùng chung; panel và Cài đặt cùng dùng; hành vi không đổi.

**Independent Test**: Cùng một nút secondary và một thẻ ở panel và Cài đặt trông/hành xử giống nhau; test cũ vẫn xanh.

- [x] T020 [PR-5] [US2] Tạo `src/ui/kit/Button.tsx` và `src/ui/kit/IconButton.tsx` (variant + token)
- [x] T021 [P] [PR-5] [US2] Tạo `src/ui/kit/Field.tsx`, `Input.tsx`, `Select.tsx`
- [x] T022 [P] [PR-5] [US2] Tạo `src/ui/kit/Card.tsx`, `Chip.tsx`, `Notice.tsx`
- [x] T023 [P] [PR-5] [US2] Tạo `src/ui/kit/Switch.tsx` và `EmptyState.tsx` (Menu/Tooltip để sau; chưa tách)
- [x] T024 [PR-5] [US2] Chuyển `src/ui/components.tsx` thành re-export lớp mỏng của kit (không phá import cũ)
- [x] T025 [PR-5] [US2] Migrate `src/side-panel/*` sang kit (gửi tin, model, quyền, ghi âm, tệp, lịch sử, thẻ Ask giữ nguyên hành vi)
- [x] T026 [PR-5] [US2] Migrate `src/options/*` sang kit
- [x] T027 [P] [US2] Unit test component kit trong `src/ui/kit/__tests__/`
- [x] T028 [US2] Chạy `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` — không hành vi nào đổi

**Checkpoint**: Panel và Cài đặt dùng chung kit; US2 kiểm độc lập được.

---

## Phase 5: User Story 3 - Chữ đọc đúng ở nhiều ngôn ngữ (Priority: P2)

**Goal**: Inter cục bộ cho toàn UI và câu trả lời; tiếng Việt hiển thị đúng dấu.

**Independent Test**: Văn bản có dấu tiếng Việt ở panel/Cài đặt/câu trả lời không rơi font khác trên nhiều máy; không gãy khi cỡ chữ lớn.

- [x] T029 [PR-2] [US3] Bỏ serif cho `.nb-answer`, dùng Inter trong `src/ui/index.css`; giữ `font-mono` cho mã
- [ ] T030 [US3] Kiểm thủ công hiển thị dấu tiếng Việt (3 ngôn ngữ, light/dark) và ghi kết quả — chưa chạy (cần trình duyệt)
- [ ] T031 [US3] Kiểm cỡ chữ lớn của trình duyệt không tràn khỏi khung — chưa chạy (cần trình duyệt)

**Checkpoint**: Kiểu chữ đọc đúng; US3 kiểm độc lập được.

---

## Phase 6: User Story 4 - Khung trang đang điều khiển + gợi ý `@` (Priority: P2)

**Goal**: Danh sách trang điều khiển trong một khung thu gọn (favicon, mỗi trang một dòng); ô nhập nói rõ cách thêm trang bằng `@`.

**Independent Test**: Chia sẻ nhiều tab → khung hiện một dòng/trang có favicon, đóng/mở được; gõ `@` lọc theo chữ và thêm trang.

- [x] T032 [PR-6] [US4] Tạo `src/side-panel/ControlledPages.tsx` (tiêu đề + số lượng, một dòng/trang có favicon + tiêu đề + tên miền + bỏ chia sẻ, **bấm dòng thì chuyển sang tab đó**, thu gọn với `aria-expanded`/`aria-controls`, favicon thay thế khi thiếu/lỗi)
- [x] T033 [PR-6] [US4] Thay dãy chip `TabBar` bằng `ControlledPages` trong `src/side-panel/App.tsx`; giữ trạng thái thu gọn qua vẽ lại; **thu gọn mặc định khi > 1 trang**
- [x] T034 [PR-6] [US4] Giữ `TabPicker` (trình `@`) trong `src/side-panel/TabBar.tsx`, thêm favicon thay thế
- [x] T035 [PR-6] [US4] Viết lại placeholder/gợi ý `@` trong `src/side-panel/Composer.tsx` + thêm chuỗi vào cả 3 catalogue
- [x] T036 [US4] Unit test logic khung + lọc `@` trong `src/side-panel/__tests__/`

**Checkpoint**: Khung trang và `@` hoạt động; US4 kiểm độc lập được.

---

## Phase 7: User Story 5 - Cài đặt thân thiện (Priority: P3)

**Goal**: Bố cục thẻ nhất quán, có trạng thái rỗng, phản hồi khi lưu, responsive.

- [x] T037 [P] [PR-7] [US5] Chuẩn hóa bố cục thẻ/tiêu đề/gợi ý cho các `src/options/*Section.tsx` và `*Card.tsx` bằng kit
- [x] T038 [P] [PR-7] [US5] Trạng thái rỗng có hướng dẫn (providers, shortcuts, memory) dùng `EmptyState`
- [x] T039 [PR-7] [US5] Thêm `src/options/SavedHint.tsx` ("Đã lưu" hiện sau khi ghi, khoá `common.saved`); variant danger cho hành động phá huỷ đã có
- [x] T040 [PR-7] [US5] Kiểm bố cục `src/options/App.tsx` ở bề rộng hẹp (một cột) và rộng

**Checkpoint**: Cài đặt thân thiện; US5 kiểm độc lập được.

---

## Phase 8: User Story 6 - Hiệu ứng có mục đích (Priority: P3)

**Goal**: Phản hồi cho thao tác chính theo Motion Catalog; tôn trọng giảm chuyển động.

- [x] T041 [PR-8] [US6] Áp hiệu ứng theo Motion Catalog: gửi tin, chụp ảnh (chỉ **nháy nhẹ ở nút/chip**, không chớp toàn màn hình), hover, cuộn, mở/đóng khung trang, popover `@`/menu, chip thêm/bỏ, sao chép, nav Cài đặt
- [x] T042 [PR-8] [US6] Đặt mọi hiệu ứng sau `motion-safe:`; kiểm `prefers-reduced-motion` vô hiệu hết
- [ ] T043 [PR-8] [US6] Kiểm không gây nhảy bố cục (CLS) khi agent stream tin nhắn — chưa chạy (cần trình duyệt)

**Checkpoint**: Hiệu ứng có mục đích, an toàn chuyển động; US6 kiểm độc lập được.

---

## Phase 9: User Story 7 - Bộ icon nhất quán (Priority: P3)

**Goal**: Icon cùng hệ (nét 1.5px, lưới 24, size 16/20/24), có icon phù hợp cho chức năng mới.

- [x] T044 [PR-9] [US7] Chuẩn hóa nét/size icon trong `src/ui/icons.tsx` (1.8px → 1.5px)
- [x] T045 [P] [PR-9] [US7] Thêm icon mới: chevron thu gọn, camera/chụp ảnh, mở rộng–thu gọn, quả địa cầu (favicon thay thế), notice, liên kết ngoài, ghim, vòng xoay loading
- [x] T046 [PR-9] [US7] Rà icon đứng riêng có vùng bấm đủ lớn; favicon lỗi luôn có icon thay thế

**Checkpoint**: Bộ icon nhất quán; US7 kiểm độc lập được.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [x] T047 [P] Xác nhận `grep -ri "nanobrowser"` = 0 ở phần người dùng thấy (SC-001)
- [ ] T048 [P] Chạy `pnpm autorun` chụp panel + Cài đặt ở 3 ngôn ngữ, light/dark; lưu vào `fixtures/.results/`; chuẩn bị asset store cho **Chrome Web Store + Edge Add-ons** — bạn tự chạy
- [x] T049 [P] Chạy `pnpm prettier` và sửa định dạng
- [x] T050 Chạy `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` — tất cả đạt
- [x] T051 Rà `PRIVACY.md` vẫn đúng về dữ liệu rời trình duyệt sau khi đổi tên (nội dung chính sách không đổi)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: không phụ thuộc — bắt đầu ngay
- **Foundational (Phase 2)**: phụ thuộc Setup — **chặn** mọi US
- **User Stories (Phase 3–9)**: đều sau Foundational
- **Polish (Phase 10)**: sau khi các US mong muốn xong

### User Story Dependencies

- **US1 (P1)**: sau Foundational — độc lập
- **US2 (P1)**: sau Foundational — độc lập; US1 (đổi chuỗi) chạm nhiều tệp giống US2 nên **làm US1 trước** để tránh xung đột
- **US3 (P2)**, **US4 (P2)**: sau Foundational; US4 dùng kit nếu US2 xong trước (không bắt buộc)
- **US5 (P3)**, **US6 (P3)**, **US7 (P3)**: sau Foundational; US6/US7 dùng dần khi UI ổn định
- **Thứ tự đề xuất (một người)**: Foundational → US1 → US2 → US3 → US4 → US5 → US6 → US7 → Polish

### Within Each User Story

- Tạo component/asset trước, tích hợp sau; mỗi story kiểm được độc lập trước khi sang story kế
- Không test-first bắt buộc; nhưng test parity catalogue và test logic khung phải có

### Parallel Opportunities

- T002, T003 song song ở Setup
- T005–T007 song song ở Foundational
- T011, T012, T013 song song (khác tệp catalogue)
- T015, T017 song song (tài liệu / asset khác tệp)
- T021–T023 song song (component kit khác tệp)
- T037, T038 song song; T045 song song; T047–T049 song song ở Polish

---

## Mapping Phase → PR

| Phase | PR | Nhánh |
|---|---|---|
| 1 Setup, 2 Foundational | PR-1, PR-2 | `002a-brand-tokens`, `002b-font-inter` |
| 3 US1 | PR-3, PR-4 | `002c-rename-nexora`, `002d-logo-and-assets` |
| 4 US2 | PR-5 | `002e-ui-kit` |
| 5 US3 | PR-2 (phần kiểu chữ) | `002b-font-inter` |
| 6 US4 | PR-6 | `002f-controlled-pages` |
| 7 US5 | PR-7 | `002g-settings-polish` |
| 8 US6 | PR-8 | `002h-motion` |
| 9 US7 | PR-9 | `002i-icons` |
| 10 Polish | — | kiểm trước khi phát hành |

---

## Implementation Strategy

### MVP First (US1 + Foundational)

1. Phase 1 Setup → Phase 2 Foundational (token cam + font)
2. Phase 3 US1 (đổi tên + logo/mark + asset)
3. **STOP & VALIDATE**: `grep "Nanobrowser"` = 0; panel/Cài đặt hiện tên mới + màu cam; đây là MVP nhận diện có thể phát hành

### Incremental Delivery

1. Foundational → nền token/font
2. US1 → nhận diện mới (MVP)
3. US2 → UI kit (panel + Cài đặt dùng chung)
4. US3 → font tiếng Việt đúng
5. US4 → khung trang + `@`
6. US5 → Cài đặt thân thiện
7. US6 → hiệu ứng
8. US7 → bộ icon
9. Polish → kiểm nhận diện, thị giác, chất lượng, `PRIVACY`

Mỗi PR theo `CONTRIBUTING.md` là **một thay đổi**, giữ diff gọn; các US độc lập nên có thể phát hành tăng dần.

---

## Notes

- `[P]` = khác tệp, không phụ thuộc
- Không chạm `src/browser-control/`; đổi định danh dữ liệu (`nb.*`, IndexedDB) một lần cho sạch (sản phẩm mới) — đổi **nhất quán** để không lệch khoá
- Mọi chuỗi mới phải có ở cả 3 catalogue; test `src/ui/__tests__/catalogues.test.ts` phải đạt
- Không thêm dependency (kể cả thư viện icon) nếu chưa được duyệt
- Mọi hiệu ứng phải tôn trọng `prefers-reduced-motion`
- Commit sau mỗi task hoặc nhóm logic; dừng ở mỗi checkpoint để kiểm story độc lập
- Tránh: để nhận diện nửa vời (lẫn tên cũ), hard-code hex ngoài token, thêm hiệu ứng gây nhảy bố cục
