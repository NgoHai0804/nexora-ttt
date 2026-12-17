# Tasks: Nhắm mục tiêu bằng selector và bằng point/vision

**Feature**: `specs/008-selector-point-targets` · **Plan**: `plan.md` · **Spec**: `spec.md`

## Phase 1 — Protocol và kiểu dùng chung (foundational)

- [x] T1.1 `protocol/schemas.ts`: thêm `isSelectorTarget`, `isPointTarget` (giữ `SelectorTargetSchema`/`PointTargetSchema`). refs: FR-001, FR-004
- [x] T1.2 `protocol/results.ts`: thêm `ActionReceipt.targetMechanism?: 'ref' | 'semantic' | 'selector' | 'point'`. refs: FR-006
- [x] T1.3 `core/refs.ts`: `RefRecord['source']` thêm `'selector'`; `Shown`/`lookupRef` không đổi. refs: FR-003
- [x] T1.4 `core/text.ts`: `receiptLines` in `targetMechanism` sau `mechanism`. refs: FR-006
- [x] T1.5 `core/controller.ts`: `TabState.lastShot` (khai báo kiểu `ScreenshotRecord`), khởi tạo `null`, xoá khi detach. refs: FR-008

## Phase 2 — US1: Selector làm phương án dự phòng (P1)

- [x] T2.1 [US1] `core/interaction/resolve.ts`: nhánh selector trong `resolveTarget` — `DOM.getDocument` (`pierce:false`) + `DOM.querySelectorAll` trên session khung đích; 0 → `NO_MATCH`, >1 → `AMBIGUOUS_TARGET`, 1 → `DOM.describeNode` → `registry.assign` (source `'selector'`) → thêm vào `KnownSet`. refs: FR-001, FR-002, FR-009
- [x] T2.2 [US1] `core/interaction/resolve.ts`: `ResolvedTarget.via` thêm `'selector'`; `revalidate` nhánh selector chạy lại `DOM.querySelectorAll` (đúng 1 node + cùng `backendNodeId`, ngược lại `NO_MATCH`/`AMBIGUOUS_TARGET`/`TARGET_CHANGED`) — chạy trước mỗi press/release qua `assertAsShown`. refs: FR-003
- [x] T2.3 [P] [US1] `core/tools/act.ts`, `core/tools/text.ts`, `core/tools/fill.ts`: đặt `targetMechanism: target.via` vào biên nhận. refs: FR-006
- [x] T2.4 [P] [US1] Unit `core/__tests__/selector-target.test.ts` + payload `core/__tests__/payloads/selector-query.json` (khớp 1/0/>1, đổi node). refs: FR-002, FR-003, SC-001
- [x] T2.5 [P] [US1] Fixture `fixtures/pages/w-selector.html` (nút có `id`, không role/name phân biệt). refs: SC-001
- [x] T2.6 [US1] Scenario `src/background/scenarios/set-w.ts`: W-1 (khớp duy nhất + biên nhận `selector`), W-2 (0/>1 bị từ chối). Đăng ký `'W'` trong `registry.ts`, import trong `index.ts`. refs: SC-001, SC-003

## Phase 3 — US2: Point/vision cho app canvas (P1)

- [x] T3.1 [US2] `core/tools/observe.ts`: handler `screenshot` ghi `TabState.lastShot` (`origin`, `scale`, `cssWidth`, `cssHeight`, `actionSeq`, `loaders`, `at`). refs: FR-008
- [x] T3.2 [US2] `core/interaction/pointer.ts`: `dispatchPointClick` — một chuỗi `mouseMoved`/`mousePressed`/`mouseReleased` ở toạ độ top-level, race dialog + cue; trước release hit-test lại điểm và phân loại lại (category đổi → `TARGET_CHANGED`). refs: FR-005, FR-009
- [x] T3.3 [US2] `core/tools/act.ts` (`click`): nhánh point — điều kiện `lastShot` mới nhất (else `TARGET_CHANGED`), quy đổi `origin + point − scroll`, `nodeAtViewportPoint` + `classifyOn` + `confirmGate`, gọi `dispatchPointClick`, biên nhận `targetMechanism: 'point'`; điểm ngoài khung nhìn → `NOT_VISIBLE`; không node → phân loại `none`. refs: FR-004, FR-005, FR-008, FR-009
- [x] T3.4 [US2] `extension/agent-session.ts`: thêm `selector` và `vision` vào `capabilities` (giữ `handover: true`). refs: FR-007
- [x] T3.5 [US2] `agent/tools.ts`: `toolsForRun`/`allTools` bỏ biến thể `point` khỏi JSON Schema của `target` khi `!vision` (và `selector` khi phiên không có). refs: FR-004, SC-002
- [x] T3.6 [P] [US2] Unit `core/__tests__/point-target.test.ts` + payload `point-shot.json` (mapping `origin`/`scale`/scroll; thiếu `lastShot`; scale 2). refs: FR-008, SC-004
- [x] T3.7 [P] [US2] Unit `agent/__tests__/loop.test.ts`: schema `target` bỏ nhánh point khi `!vision`. refs: FR-004, SC-002
- [x] T3.8 [P] [US2] Fixture `fixtures/pages/w-canvas.html`, `fixtures/pages/w-hidpi.html`. refs: SC-004
- [x] T3.9 [US2] Scenario set W: W-3 (point trên canvas trúng đích + biên nhận `point`), W-4 (thiếu ảnh → lỗi), W-5 (point trên nút delete vẫn hỏi). refs: FR-005, SC-002, SC-004

## Phase 4 — US3: Không thay thế ngầm, ghi rõ cơ chế (P1)

- [x] T4.1 [US3] `protocol/__tests__/protocol.test.ts`: `targetMechanism` render đúng cho ref/semantic/selector/point. refs: FR-006, SC-003
- [x] T4.2 [US3] Đối chiếu biên nhận trong scenario W-1 (selector) và W-3 (point) nêu đúng cơ chế; không có nhánh nào đổi ngầm ref ↔ selector/point. refs: FR-006, FR-009, SC-003

## Phase 5 — Polish và tài liệu

- [x] T5.1 `AGENTS.md`: sửa câu "Elements are never found through Puppeteer. No selectors…" giữ ý "không qua Puppeteer", bổ sung selector (DOM/CDP, khớp duy nhất, tái kiểm tra) và point cho model vision; làm rõ bất biến #1. refs: FR-011, SC-006
- [x] T5.2 `docs/browser-control/guarantees.md`: làm rõ #1/#4 với target mở rộng (nêu tên cơ chế + tái kiểm tra). refs: FR-006, FR-011
- [x] T5.3 `docs/browser-control/overview.md`: mô tả nhắm bằng selector/point. refs: FR-011
- [x] T5.4 `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`. refs: SC-005
- [ ] T5.5 `pnpm autorun scenarios --args '{"sets":["W"]}'` và hồi quy `--args '{"sets":["D"]}'`. refs: SC-001, SC-004 — chạy tay trước khi merge (cần Chrome for Testing).
- [ ] T5.6 `pnpm autorun scenarios --args '{"sets":["W"]}' --scale 2` (point trúng đích ở scale 2). refs: SC-004 — chạy tay trước khi merge (cần Chrome for Testing).
- [ ] T5.7 `pnpm autorun permission-warnings` → 0 cảnh báo cài đặt mới. refs: FR-010, SC-005 — chạy tay trước khi merge.

## Phụ thuộc giữa các story

- Phase 1 chặn tất cả.
- US1 (selector) độc lập với US2 (point); có thể làm song song sau Phase 1.
- US3 dựa vào trường `targetMechanism` từ Phase 1 và được kiểm ở cả hai story.

## MVP

US1 (selector) sau Phase 1 là một MVP độc lập: rẻ, an toàn, không cần vision.
