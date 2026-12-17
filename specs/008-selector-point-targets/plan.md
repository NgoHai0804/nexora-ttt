# Implementation Plan: Nhắm mục tiêu bằng selector và bằng point/vision

**Feature**: `specs/008-selector-point-targets/spec.md` · **Branch**: `008-selector-point-targets`
**Ngày**: 2026-12-17 · **Phụ thuộc**: độc lập; hợp lý khi làm sau `specs/004` và `specs/007` (đã xong).

## 1. Quyết định đã chốt

1. **Không thêm tool mới.** `SelectorTargetSchema` và `PointTargetSchema` đã có trong `src/browser-control/protocol/schemas.ts:19-25` và đã nằm trong `TargetSchema`. Hai cách nhắm này đi vào đúng pipeline hiện có — resolve → actionability → gate → dispatch → biên nhận — cho `click`, `set`, `fill_form`, `type`, `press`, `hover`, `scroll`.
2. **Bỏ chặn có kiểm soát.** Nhánh cuối của `resolveTarget` (`src/browser-control/core/interaction/resolve.ts:134-140`) không còn ném `CAPABILITY_DISABLED` cho mọi selector/point; nó phân giải thật. Cổng capability vẫn còn: `controller.ts` chỉ cho `selector`/`vision` qua khi phiên được cấp (mục 11).
3. **Selector phân giải bằng CDP, không Puppeteer, không xuyên shadow.** `DOM.getDocument` (`pierce: false`) trên session của **khung đích**, rồi `DOM.querySelectorAll({ nodeId, selector })`. Khớp **đúng một** node mới nhận; 0 → `NO_MATCH`, >1 → `AMBIGUOUS_TARGET` (kèm vài `id`/tag để người dùng chỉnh). `DOM.querySelectorAll` không xuyên shadow root (kể cả mở) — khớp làm rõ 2026-12-17; không dùng `Runtime.evaluate` chứa selector (giữ câu `AGENTS.md` "no selector-based evaluate").
4. **Node từ selector thành một ref.** Sau khi khớp duy nhất, lấy `backendNodeId` bằng `DOM.describeNode`, gán ref qua `registry.assign` với `source` mới `'selector'`, và **thêm vào `KnownSet` của phiên** với bản in (role/name) đọc lúc đó. Nhờ vậy `resolveRecord`, `assertAsShown`, `waitForActionable` và `gateTarget` dùng nguyên trạng; biên nhận tự nhiên có `[ref]`.
5. **Tái kiểm tra selector trước khi gửi** (FR-003). Khi `ResolvedTarget.via === 'selector'`, mỗi `revalidate` (trong `resolveRecord`/`assertAsShown`, tức trước mỗi press và release) chạy lại `DOM.querySelectorAll`: vẫn phải đúng một node **và cùng `backendNodeId`**. 0 → `NO_MATCH`; >1 → `AMBIGUOUS_TARGET`; một node khác → `TARGET_CHANGED`. Bổ sung cho bước so AX identity đã có.
6. **Point lấy mốc từ ảnh chụp gần nhất của tab** (làm rõ 2026-12-17). `screenshot` ghi vào `TabState.lastShot`: `{ origin, scale, cssWidth, cssHeight, actionSeq, loaders, at }` (từ `ScreenshotData` sẵn có: `origin`, `scale`). Point là **CSS pixel của ảnh**; toạ độ trang = `origin + point`; toạ độ viewport = toạ độ trang − `scrollOffset`. `scale` đã gói độ lệch device pixel ratio (kích thước ảnh theo CSS pixel là `shot.width / scale`), nên Retina đúng mà không cần hệ số riêng.
7. **Nhận point theo kiểu "fail closed".** Chỉ nhận khi có `lastShot` **và** nó là ảnh mới nhất: `lastShot.actionSeq === tab.actionSeq` (không hành động nào sau ảnh) và `loaders` khớp (không tài liệu mới). Nếu không → lỗi có kiểu (`TARGET_CHANGED`, thông điệp "take a new screenshot"). Ngoài khung nhìn → `NOT_VISIBLE` (không tự cuộn mù).
8. **Phần tử dưới điểm được phân loại.** `nodeAtViewportPoint` (`core/geometry.ts:47-63`) trên session gốc trả về `backendNodeId`/`frameId` ở tầng trên. Có node → resolve sang probe world, đọc AX identity, `classifyOn` rồi `confirmGate` (submit/pay/delete hỏi như với ref). Không có node (canvas/không DOM) → vẫn gửi ở tầng toạ độ, phân loại `'none'` (không đoán), ghi rõ trong biên nhận.
9. **Gửi point một lần, không thử lại.** Thêm `dispatchPointClick` vào `core/interaction/pointer.ts`: một chuỗi `mouseMoved` → `mousePressed` → `mouseReleased` ở toạ độ top-level, có race với dialog (`watchDialog`) và cue host (`beforePress`), **một lần gửi**. Không arm guard theo node (không có node). Trước release, hit-test lại điểm và phân loại lại: category đổi so với đã duyệt → `TARGET_CHANGED` (cùng tinh thần `assertJudged`, bất biến #3/#4).
10. **Biên nhận nêu rõ cơ chế target** (FR-006). Thêm trường tuỳ chọn `ActionReceipt.targetMechanism: 'ref' | 'semantic' | 'selector' | 'point'` (`protocol/results.ts`); `ResolvedTarget.via` mở rộng `'ref' | 'semantic' | 'selector'`; point đặt trực tiếp `'point'`. `receiptLines` (`core/text.ts:152-185`) in nó ngay sau `mechanism`.
11. **Capability.** Phiên agent bật `selector` (luôn) và `vision` (khi model có thị giác) — `controller.ts` `#allowed` (`579-581`) chỉ lọc `devtools`; `src/extension/agent-session.ts` thêm hai capability. `devtools` vẫn đóng (mục 12 ở `AGENTS.md` giữ nguyên).
12. **Ẩn point khỏi model không vision.** `toolsForRun`/`allTools` (`src/agent/tools.ts`) biến đổi JSON Schema của `target`: bỏ nhánh có `x`/`y` (point) khi `!vision`, bỏ nhánh `selector` khi phiên không có `selector`. Danh sách tool cố định từ đầu tới cuối run nên prefix prompt vẫn cache được. `screenshot` tiếp tục ẩn khi `!vision` (đã có).
13. **`screenshot` là điều kiện của point.** Ghi `lastShot` trong handler `screenshot`; `labels: true` đã có giúp model chọn điểm. Không đổi cơ chế screenshot khác.
14. **Hạn mức.** Tái dùng `ACTIONABILITY_BUDGET_MS`/`timeoutMs` (5 s) sẵn có cho selector; point không có bước chờ actionability, chỉ hit-test + phân loại lại tức thời. Mọi lỗi sau khi đã gửi mang `delivered` đúng (bất biến #3, #5).
15. **Không quyền Chrome mới**; `devtools` và `eval`/`script` không đổi.
16. **Sửa `AGENTS.md` có kiểm soát** (FR-011): câu "Elements are never found through Puppeteer. No selectors…" giữ ý "không qua Puppeteer", bổ sung selector được phép qua DOM/CDP (khớp duy nhất, tái kiểm tra) và point được phép cho model vision; làm rõ bất biến #1 giữ bằng *nêu tên cơ chế trong biên nhận* + *tái kiểm tra*.

## 2. Thay đổi

- `src/browser-control/protocol/schemas.ts` — giữ `SelectorTargetSchema`/`PointTargetSchema`; thêm `isSelectorTarget`, `isPointTarget`.
- `src/browser-control/protocol/results.ts` — `ActionReceipt.targetMechanism`.
- `src/browser-control/core/refs.ts` — `RefRecord['source']` thêm `'selector'`.
- `src/browser-control/core/interaction/resolve.ts` — nhánh selector trong `resolveTarget`; `via` mở rộng; `revalidate` có nhánh `'selector'` (chạy lại `DOM.querySelectorAll`).
- `src/browser-control/core/interaction/pointer.ts` — `dispatchPointClick`.
- `src/browser-control/core/tools/act.ts` — `click` nhận nhánh point: điều kiện `lastShot`, quy đổi toạ độ, phân loại phần tử dưới điểm, `confirmGate`, gọi `dispatchPointClick`, biên nhận `targetMechanism: 'point'`.
- `src/browser-control/core/tools/act.ts` (`click`/`hover`/`scroll`), `core/tools/text.ts` (`set`/`type`/`press`), `core/tools/fill.ts` (`fill_form`) — truyền `targetMechanism` vào biên nhận (từ `ResolvedTarget.via`).
- `src/browser-control/core/tools/observe.ts` — ghi `TabState.lastShot` trong `screenshot`.
- `src/browser-control/core/controller.ts` — `TabState.lastShot`; không đổi quyền.
- `src/browser-control/core/text.ts` — `receiptLines` in `targetMechanism`.
- `src/agent/tools.ts` — `toolsForRun`/`allTools` bỏ biến thể point (và selector) khỏi schema `target` theo capability.
- `src/extension/agent-session.ts` — thêm `selector` và `vision` vào `capabilities`.
- `src/background/scenarios/registry.ts` — thêm `'W'` vào `FixtureSet`; `index.ts` import `set-w.ts`.
- `fixtures/pages/w-selector.html`, `w-canvas.html`, `w-hidpi.html` — trang fixture.
- `AGENTS.md`, `docs/browser-control/guarantees.md` (#1/#4 với target mở rộng).

## 3. Kiểm thử

- **Unit (payload CDP ghi lại)**: `core/__tests__/selector-target.test.ts` (khớp 1/0/>1 → resolve/`NO_MATCH`/`AMBIGUOUS_TARGET`; đổi node → `TARGET_CHANGED`), dùng payload `core/__tests__/payloads/selector-query.json`. `core/__tests__/point-target.test.ts` (quy đổi `origin`/`scale`/scroll; thiếu `lastShot` → lỗi; Retina scale 2), payload `point-shot.json`.
- **Unit receipt/schema**: `protocol.test.ts` — `targetMechanism` render; `agent/__tests__/loop.test.ts` — schema `target` bỏ nhánh point khi `!vision`.
- **Scenario set W** (`src/background/scenarios/set-w.ts`): W-1 selector khớp duy nhất (click/nhận đúng node + biên nhận `selector`); W-2 selector 0/>1 bị từ chối có kiểu; W-3 point trên fixture canvas (model vision) trúng đích, biên nhận `point`; W-4 point thiếu ảnh chụp → lỗi; W-5 point trên nút delete → vẫn hỏi category.
- **Fixture**: `fixtures/pages/w-selector.html` (nút có `id`, không role/name phân biệt), `w-canvas.html` (vùng bấm không DOM node), `w-hidpi.html`.
- **Chạy**: `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`, rồi `pnpm autorun scenarios --args '{"sets":["W"]}'` và `pnpm autorun scenarios --args '{"sets":["D"]}'` (hồi quy click/pointer).

## 4. Hạn mức chốt

| Hạng mục | Giá trị |
|---|---|
| Khớp selector | đúng 1 node; 0 → `NO_MATCH`; >1 → `AMBIGUOUS_TARGET` |
| Shadow root | không xuyên (kể cả mở) |
| Mốc point | `lastShot` (ảnh gần nhất, cùng `actionSeq`/`loaders`) |
| Toạ độ point | CSS pixel của ảnh; trang = `origin + point`; viewport = trang − scroll |
| Hạn mức point | không có bước chờ; một lần gửi; phân loại lại trước release |
| Selector budget | `ACTIONABILITY_BUDGET_MS` (5 s) sẵn có |

## 5. Rủi ro và cách xử lý

- **`DOM.querySelectorAll` cross-frame**: gửi trên session của khung đích (không phải session gốc); nếu khung không tới được → `FRAME_DETACHED`. Ghi rõ trong lỗi.
- **Selector dài/không ổn định**: tái kiểm tra trước khi gửi bắt được node đổi; node đổi → `TARGET_CHANGED`, không đoán.
- **Point lệch do trang cuộn/đổi giữa ảnh và cú bấm**: từ chối khi có hành động/tài liệu mới kể từ ảnh; yêu cầu chụp lại. Đây là chủ ý (fail closed), không phải thay thế ngầm.
- **Point trên vùng không DOM**: vẫn gửi ở tầng toạ độ và ghi rõ "phần tử dưới điểm không xác định"; phân loại 'none' nên không bỏ sót một category đã nhận ra.
- **Trùng với `AGENTS.md`**: câu "no selectors" phải được sửa cùng lúc, nếu không docs và code lệch nhau (FR-011).
- **Prompt prefix của agent**: việc ẩn biến thể point theo capability diễn ra **trước khi run bắt đầu**; trong một run danh sách không đổi.

## 6. Tài liệu phải cập nhật

`AGENTS.md` (ràng buộc "no selectors" → có kiểm soát; bất biến #1), `docs/browser-control/guarantees.md` (#1/#4 với target mở rộng: nêu tên cơ chế trong biên nhận + tái kiểm tra), `docs/browser-control/overview.md` (quan sát resolve selector/point).
