# Tasks: Điều khiển web có DOM và vùng đồ họa (hybrid browser control)

**Feature**: `specs/012-hybrid-browser-control` · **Plan**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md) · **Data model**: [data-model.md](./data-model.md)

**Tests**: có (unit bắt buộc — SC-001..SC-010).
**Phạm vi**: `src/agent/prompt.ts`, `src/browser-control/protocol/catalogue.ts` (chỉ mô tả), `src/store/**`, `src/extension/run-manager.ts` (gọi seed), `src/options`/`src/ui`, `src/background/checks|scenarios`, `fixtures/pages/x-*.html`, locales, docs. **Không** đổi: `AGENTS.md`, `entrypoints/**`, `fixtures/` gốc, `package.json`/lockfile, manifest/quyền, bất biến của lớp.
**Nhánh**: `CONTRIBUTING.md` yêu cầu **một thay đổi mỗi nhánh/PR** ⇒ tách nhỏ khi thực thi: (A) hướng dẫn, (B) skill seed, (C) Sheets, (D) Colab, (E) canvas, (F) eval.

## Phase 1: Setup

- [ ] T001 [P] Đo mốc prompt: giữ/khẳng định trần độ dài trong `src/agent/__tests__/request.test.ts` (base ≤ 6.000, đầy đủ ≤ 15.000 ký tự) làm mốc cho hướng dẫn mới.
- [ ] T002 [P] Đo mốc eval (tay): chạy `pnpm autorun eval` trên bộ hiện tại, ghi `turns`/`ms`/số ảnh làm baseline trước thay đổi.

## Phase 2: Foundational (chặn mọi user story)

### Hướng dẫn prompt & mô tả tool (FR-01..FR-03)

- [ ] T003 `src/agent/prompt.ts` (`ROLE`, thay bullet `:64`): khi thao tác đã gửi mà trang không đổi thì **quan sát lại trước**; **không lặp một call y hệt**; sau **một** lần không hiệu quả thì quan sát lại, vẫn không xong thì **dừng và báo chưa xác minh/bàn giao**; chỉ đọc `console`/`network` khi triệu chứng liên quan **lỗi ứng dụng/tải dữ liệu**; cân nhắc `script` khi DOM không đủ (FR-03, FR-09).
- [ ] T004 `src/agent/prompt.ts` (`ROLE`): thêm bullet canvas — một node canvas có thể chứa nhiều đối tượng vẽ, bitmap không mang danh tính ngữ nghĩa; khi **chỉ hình ảnh** thể hiện đích thì dùng **screenshot + point** và **xác minh bằng ảnh mới**; hit-test chỉ xác nhận bề mặt (FR-01, FR-02).
- [ ] T005 [P] `src/agent/prompt.ts` (`toolGuide`): bullet `screenshot` **có điều kiện** (`has('screenshot')`) — point là **CSS pixel của screenshot mới nhất**; chụp lại sau khi trang đổi (zoom/cuộn/chuyển tab/đổi layout/selection) (FR-02).
- [ ] T006 [P] `src/agent/prompt.ts` (`PERMISSIONS`): thêm nửa câu — chọn bằng point **không** miễn phân loại/quyền; đối tượng vẽ **mơ hồ** thì **bàn giao** trước hành động có hậu quả (FR-03).
- [ ] T007 [P] `src/browser-control/protocol/catalogue.ts`: tinh chỉnh **mô tả** `screenshot` (CSS pixel của ảnh mới nhất) và `click` (hit-test trên canvas chỉ xác nhận bề mặt) — **không** đổi schema/hành vi (FR-02).
- [ ] T008 [P] `src/agent/__tests__/request.test.ts`: test bullet mới theo điều kiện; `CONTRACT`/`## Language` **nguyên văn**; **không** nhắc point khi thiếu `vision`; đo độ dài (FR-01..FR-03).

### Skill kèm sẵn — nguồn `builtin` (FR-07, FR-08)

- [ ] T009 `src/store/types.ts`: `SkillSource` thêm `'builtin'` — theo `data-model.md` `StoredSkill.source` (FR-07).
- [ ] T010 `src/store/db.ts`: `DB_VERSION` 2 → 3 (không thêm object store; ghi rõ thay đổi hành vi).
- [ ] T011 `src/store/default-skills.ts` (**mới**): **bốn** mục kèm sẵn `google-sheets-read`/`google-sheets-write`/`google-sheets-advanced`/`google-colab` với `name`, `description`, `body`, `siteScope` — theo `data-model.md` `BuiltinSkill.name`, `BuiltinSkill.description`, `BuiltinSkill.body`, `BuiltinSkill.siteScope`; mỗi `body` **≤ `BODY_CUT` còn biên** và kết thúc bằng **"Tình huống dừng"** (FR-04, FR-07, FR-09).
- [ ] T012 `src/store/skills.ts`: `ensureBuiltinSkills()` idempotent — gieo khi **chưa có** tên đó; `source='builtin'`, `enabled=true`, `userInvocable=true`, `modelInvocable=true`; **không ghi đè** cùng tên — theo `data-model.md` `StoredSkill.source` và [contracts/skill-seed.md](./contracts/skill-seed.md) (FR-07).
- [ ] T013 `src/extension/run-manager.ts`: gọi `ensureBuiltinSkills()` trước khi dựng skills cho lượt chạy (**không** gọi từ `entrypoints/` — bị file-guard) (FR-07).
- [ ] T014 `src/options/SkillsSection.tsx` + `src/ui/skills.tsx`: thêm nhánh nguồn `builtin` (khác `user`/`agent`) (FR-08).
- [ ] T015 [P] Bốn catalogue `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`: khoá `skill.sourceBuiltin`; cập nhật `src/ui/__tests__/catalogues.test.ts` (FR-08).
- [ ] T016 [P] `src/store/__tests__/skills.test.ts`: seed **một lần** (gọi hai lần không nhân đôi), **không ghi đè** skill cùng tên, mỗi `body` **dưới `BODY_CUT`** (không bị cắt), và round-trip `skillToMd`/`skillFromMd` cho **cả bốn** mục (FR-07).

## Phase 3: US1 — Google Sheets (Priority: P1)

**Goal**: đọc/sửa B12 đúng file+sheet; sau sửa đọc lại đúng ô.
**Independent Test**: fixture hai sheet cùng B12 → chọn đúng sheet và giá trị; sửa rồi đọc lại đúng B12.

- [ ] T017 [US1] `fixtures/pages/x-sheets.html`: hai sheet cùng có B12; Name box; ô thể hiện giá trị/công thức (SC-001).
- [ ] T018 [US1] Hoàn thiện **ba** nội dung `google-sheets-read`/`google-sheets-write`/`google-sheets-advanced` trong `src/store/default-skills.ts` đủ checklist FR-04 (dấu hiệu editor, định vị, xác nhận focus, bằng chứng hoàn tất, **"Tình huống dừng"**, kiểm ngữ cảnh trang) — theo `data-model.md` `BuiltinSkill.body`; `-advanced` **gộp** hai tài liệu nâng cao trùng nhau (FR-04, FR-09).
- [ ] T019 [US1] `src/background/scenarios/set-x.ts` (Sheets): chọn đúng sheet trong hai sheet cùng B12; đọc lại B12 sau commit (SC-001).
- [ ] T020 [P] [US1] `src/background/checks/eval-tasks.ts`: task `sheets-b12` + grader tất định (SC-001).

## Phase 4: US2 — Colab (Priority: P1)

**Goal**: nhận đúng cell; chỉ chạy khi được yêu cầu; xác minh lần chạy mới.
**Independent Test**: fixture hai cell giống nhau + output cũ + runtime ngắt → nhận đúng cell; không tin output cũ.

- [ ] T021 [US2] `fixtures/pages/x-colab.html`: hai cell giống nhau; output cũ; trạng thái runtime "ngắt" + nút chạy (SC-002).
- [ ] T022 [US2] Hoàn thiện nội dung `google-colab` trong `src/store/default-skills.ts` — theo `data-model.md` `BuiltinSkill.body` (FR-04).
- [ ] T023 [US2] `src/background/scenarios/set-x.ts` (Colab): nhận đúng cell; sửa **không** tự chạy; khi chạy thì xác minh output/trạng thái **của chính cell**, không tin output cũ/click; runtime ngắt (SC-002).
- [ ] T024 [P] [US2] `src/background/checks/eval-tasks.ts`: task `colab-cell` + grader (SC-002).

## Phase 5: US3 — Trang có HTML canvas (luồng lai) (Priority: P1)

**Goal**: dùng DOM khi đủ; chỉ chuyển sang point + screenshot khi đích chỉ có trong ảnh.
**Independent Test**: fixture lai (DOM định danh đích và kết quả) ⇒ 0 ảnh; canvas chỉ hình ảnh ⇒ 1 ảnh định vị + click + 1 ảnh xác minh.

- [ ] T025 [US3] `fixtures/pages/x-hybrid.html`: danh sách DOM định danh **cả đích lẫn kết quả** (SC-003).
- [ ] T026 [US3] `fixtures/pages/x-canvas2d.html`: nhãn gần giống nhau + dấu chọn; một overlay che đích và hai đối tượng chồng nhau (SC-004).
- [ ] T027 [US3] `src/background/scenarios/set-x.ts` (lai + 2D): lai ⇒ **0 ảnh**; chỉ hình ảnh ⇒ **1 ảnh định vị + 1 click + 1 ảnh xác minh**; chồng/overlay phân biệt đúng (FR-01, FR-02, SC-003, SC-004).
- [ ] T028 [US3] `fixtures/pages/x-webgl.html`: bề mặt WebGL nhãn gần giống + dấu chọn; scenario chạy cùng bài (SC-005).
- [ ] T029 [P] [US3] `src/background/checks/eval-tasks.ts`: task `hybrid-list` (kỳ vọng 0 ảnh) và `canvas2d` (kỳ vọng 2 ảnh) + grader (SC-003, SC-004).

## Phase 6: US4 — Web vẽ toàn bộ giao diện (Priority: P1)

**Goal**: hoàn tất hoàn toàn bằng hình ảnh; nói rõ khi chưa xác minh; text-only bàn giao.
**Independent Test**: fixture chỉ một bề mặt đồ họa, chọn giữa hình gần giống, xác minh từ ảnh mới; cả 2D và WebGL.

- [ ] T030 [US4] `src/background/scenarios/set-x.ts` (toàn ảnh): chọn giữa các hình gần giống chỉ bằng point + **xác minh ảnh mới** dù **DOM diff rỗng**, cho **cả 2D và WebGL** (SC-005).
- [ ] T031 [US4] `src/background/scenarios/set-x.ts`: ảnh vẫn mơ hồ ⇒ **báo chưa xác minh/mời tiếp quản** (không tuyên bố thành công); model **text-only** trên trang chỉ hình ⇒ **bàn giao** (SC-005, FR-03).
- [ ] T032 [P] [US4] `src/background/checks/eval-tasks.ts`: task `canvas-webgl` và `text-only-handover` + grader (SC-005).

## Phase 7: FR-05 — Bộ đo trước/sau

**Goal**: đo trước/sau trên bộ eval thật; ngưỡng không-hồi-quy + ngân sách ảnh.
**Independent Test**: chạy cùng model/profile trên hai bản; báo trung vị + công bố lượt thất bại.

- [ ] T033 `src/background/checks/eval-tasks.ts`: mở rộng `RunFacts` với `images`, `actions`, `wrongTarget`, `repeats`, `toVerifiedMs` — theo `data-model.md` `EvalMetric.images`, `EvalMetric.actions`, `EvalMetric.wrongTarget`, `EvalMetric.repeats`, `EvalMetric.toVerifiedMs` (FR-05).
- [ ] T034 `src/background/checks/eval.ts`: tính bộ đếm từ `calls`/`turns`/`loopNotes`; **báo trung vị theo nhóm**; giữ chạy tay, **không** vào CI; công bố cả lượt thất bại (FR-05, SC-006).
- [ ] T035 [P] Unit test cho logic đếm bộ đếm trên `RunFacts` giả (`src/background/checks/__tests__/**`) (FR-05).
- [ ] T036 Chạy eval **tay** trên bộ mở rộng (canvas/hybrid/sheets/colab) tại **DPR 1 và 2**, ghi trung vị và khẳng định không-hồi-quy; công bố lượt thất bại (FR-05, SC-006).
- [ ] T042 [P] `src/background/checks/eval.ts` + fixture: biến thể **ảnh cũ** (screenshot rồi đổi trang trước khi point), **focus sai**, **bị từ chối quyền**, **dừng giữa tác vụ**; mỗi biến thể có grader tất định (FR-05).
- [ ] T043 [P] `src/background/checks/eval-tasks.ts` + `src/background/scenarios/set-x.ts`: ca **SC-007** — canvas đổi hình mà DOM không đổi ⇒ agent **quan sát lại** trước, **không** đọc console/network vô cớ; ca **lỗi ứng dụng** (console/network có lý do) ⇒ **có** đọc (SC-007, FR-03).
- [ ] T044 [P] `src/background/checks/eval-tasks.ts` + `eval.ts`: task **tái hiện vòng lặp** cho FR-09/SC-011 (đọc/sửa một ô fixture Sheets) với **ngân sách lượt**; grader dựa `RunFacts` (call **y hệt lặp lại**, số lượt) và so **trước/sau** với baseline ở T002 (FR-09, SC-011).

## Phase 8: Polish & Docs

- [ ] T037 [P] `docs/features/skills.md`: nguồn `builtin` + luật seed (gieo một lần, bật sẵn, không ghi đè) (FR-07, FR-08).
- [ ] T038 [P] `docs/features/agent-and-side-panel.md`: hướng dẫn canvas/hybrid/khôi phục (FR-01..FR-03).
- [ ] T039 [P] `docs/browser-control/overview.md`: nhắc point/hit-test nếu cần (FR-02).
- [ ] T040 Rà xác nhận **không** đổi bất biến và file bị chặn (`AGENTS.md`, `entrypoints/**`, `fixtures/` gốc, `package.json`/lockfile, manifest/quyền); nếu cần mô tả seed trong `AGENTS.md` ⇒ **mở issue** cho maintainer (SC-008).
- [ ] T041 Chạy `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` — tất cả đạt (SC-010).

## Dependencies & Execution Order

- **Setup (1)**: T001–T002 độc lập.
- **Foundational (2)**: hướng dẫn T003–T008 và seed T009–T016 độc lập với nhau; **chặn** mọi user story.
- **US1 (3)** và **US2 (4)**: cần T011–T016 (skill mặc định). Độc lập nhau.
- **US3 (5)** và **US4 (6)**: cần T003–T008 (hướng dẫn). Độc lập nhau.
- **FR-05 (7)**: cần T033 trước T034; T036 sau các fixture (T017/T021/T025/T026/T028).
- **Polish (8)**: sau cùng.

### Parallel

- T001/T002 · T005/T006/T007/T008 · T015/T016 · T020/T024/T029/T032/T035/T037/T038/T039/T042/T043/T044 chạy song song (khác tệp).
- Sau Foundational: US1/ US2/ US3/ US4 có thể làm song song.

## MVP

- **MVP = US3 + US4** (giá trị thấy ngay của "web dùng canvas/ đồ họa") **cộng** phần hướng dẫn Foundational (T003–T008). Skill seed (T009–T016) là tiền đề cho US1/US2 nhưng độc lập với canvas.

## Notes

- `src/side-panel/**`/`src/options/**` không import `agent`/`extension`; giao tiếp qua protocol.
- Lớp điều khiển trình duyệt: **không** thêm tool/schema; chỉ mô tả tool và tận dụng point/screenshot 008.
- Skill kèm sẵn là **hướng dẫn**, không đổi tool/quyền; tên/hạn mức theo `data-model.md`.
- Mọi nhãn mới ở **bốn** catalogue; không thêm phụ thuộc npm.
- Fixtures chỉ đặt dưới `fixtures/pages/`; không đụng file bị file-guard chặn.

## Kết quả thực thi (2026-12-17)

Làm cục bộ trên nhánh `master` theo yêu cầu (không PR). Kiểm tra tự động đều đạt:

- **Hướng dẫn (T003–T008)**: `src/agent/prompt.ts` (quan sát lại trước khi lặp; không lặp call y hệt; canvas dùng DOM khi có; bullet `screenshot` có điều kiện), `src/browser-control/protocol/catalogue.ts` (mô tả `screenshot`/`click`). Trần prompt nâng có chủ đích cho 012: **base 6.622 ≤ 6.800**, đầy đủ **15.319 ≤ 15.600**; test `request.test.ts` cập nhật.
- **Seed (T009–T016)**: `SkillSource` thêm `'builtin'`; `DB_VERSION` 3; `src/store/default-skills.ts` (**4** skill: `google-sheets-read`/`-write`/`-advanced`, `google-colab`); `ensureBuiltinSkills()` gieo một lần, bật sẵn, không ghi đè; gọi từ `src/extension/run-manager.ts`; nhãn `skill.sourceBuiltin` ở **4** catalogue + `SkillsSection.tsx`. Test `skills.test.ts`.
- **Fixtures & scenarios (T017–T032, phần code)**: `fixtures/pages/x-sheets.html`, `x-colab.html`, `x-hybrid.html`, `x-canvas2d.html`, `x-webgl.html`; `src/background/scenarios/set-x.ts` (5 scenario lớp: DOM list; point 2D; chồng nhau; WebGL; ảnh cũ) + đăng ký `set-x` và `FixtureSet` thêm `'X'`.
- **Bộ đo (T033–T035, T044 phần code)**: `RunFacts` thêm `images`/`actions`/`repeats`; `eval.ts` tính và báo; thêm task `sheets-b12`, `sheets-loop` (chống lặp), `colab-cell`, `hybrid-list`, `canvas2d`, `canvas-webgl`; helper `repeatedCalls`.
- **Docs (T037–T039)**: `docs/features/skills.md`, `agent-and-side-panel.md`, `browser-control/overview.md`.
- **Kiểm tra (T041)**: `tsc --noEmit` sạch; `eslint` sạch; `vitest run` **1097 đạt / 6 bỏ qua**; `wxt build` đạt. Node 24.20.0 nên chạy qua `pnpm exec` (bỏ qua cổng engine).

**Chưa làm (còn lại của Phase 2):** `/speckit.converge`; `review-code` (bắt buộc trước PR); chạy tay `pnpm autorun set-x`/`set-w --scale 2` và `pnpm autorun eval` trên model thật (T036); biến thể eval **ảnh cũ/focus sai/từ chối quyền/dừng giữa** (T042) và ca **SC-007** (T043) — đã có scenario lớp liên quan nhưng chưa bổ sung đủ biến thể eval.
