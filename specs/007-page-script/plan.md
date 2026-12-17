# Implementation Plan: Chạy script trang do agent cấp

**Feature**: `specs/007-page-script/spec.md` · **Branch**: `007-page-script`
**Ngày**: 2026-12-17 · **Phụ thuộc**: `specs/004-console-network-resource` (đã xong). Độc lập với 005/006.

## 1. Quyết định đã chốt

1. **Một tool `script`** trong catalogue của lớp (`src/browser-control/protocol/catalogue.ts`): capability `eval`, `readOnly: false`, `available: true`. Không thêm tool nào khác, không đổi tool hiện có.
2. **Tham số** (`ScriptArgsSchema`, `z.strictObject`): `tabId`, `intent`, `observe?` (schema strict vẫn nhận `observe` vì agent loop thêm vào mọi mutation), `code` (1..50.000 ký tự), `world` (`isolated` mặc định | `main`), `ref?` (khung của ref từ lần quan sát gần nhất; mặc định khung chính), `timeoutMs?` (100..30.000, mặc định 5.000), `maxChars?` (100..200.000, mặc định 20.000).
3. **`devtools` vẫn đóng, `eval` mở có cổng.** `controller.ts` chỉ lọc `devtools` khỏi phiên `handover` (bỏ nhánh lọc `eval` ở `#allowed` và ở `call`). Không cấp CDP tùy ý cho agent.
4. **Cổng xác nhận riêng `confirmScript`** (`core/interaction/gate.ts`), không dùng `confirmGate` của trang: nó **bỏ qua** cả `confirmPolicy` lẫn `decideWrite`, `canRemember: false`. Từ chối → `USER_DECLINED`; hết giờ → `CONFIRMATION_TIMEOUT`; đổi site khi chờ → `TARGET_CHANGED`; không có prompt → `NEEDS_USER`. Đây là mắt an toàn bắt buộc (bất biến #11).
5. **Card xác nhận**: thêm `ConfirmRequest.script = { code, world }` (`core/ports.ts`); `PromptBroker` chuyển tiếp; `WriteCard` (`src/side-panel/Cards.tsx`) hiện tiêu đề `card.write.title.script`, khối `<pre>` nội dung script, một dòng nêu world, và bỏ dòng "site asks"/nút nhớ. Bảng thử (`PromptsTab`) cũng hiện script.
6. **World**: `isolated` chạy trong world mới qua `Page.createIsolatedWorld` (`grantUniversalAccess: false`, tên `nexora-script-<n>`) nên không thấy biến của trang; `main` chạy trong context mặc định của khung (không cần `contextId` cho khung đầu của session; ngược lại dò id qua `Runtime.executionContextCreated`).
7. **Kênh thực thi**: CDP thô `Runtime.evaluate` trên session của **khung đích** (không Puppeteer, không selector), `awaitPromise: true`, `userGesture: false`, `disableBreaks: true`, `timeout: timeoutMs`. Object trả về được serialize trong trang bằng `Runtime.callFunctionOn` (`script-result.ts`).
8. **Chọn khung**: mặc định khung chính; `ref` là bộ chọn khung nhưng vẫn là ref — phải do session được cho thấy và còn nguyên trong tài liệu (`lookupRef`), nếu không → `STALE_DOCUMENT`/`FRAME_DETACHED`.
9. **Revalidate quanh card**: so `loaderId` (`revalidate`, `assertSameDocument`); tài liệu mới → `TARGET_CHANGED`/`FRAME_DETACHED`. Phê duyệt gắn với tài liệu và site đã hiện trên card.
10. **Hạn mức (chốt ở plan)**: thời gian mặc định **5.000 ms**, tối đa **30.000 ms**; kết quả mặc định **20.000 ký tự**, tối đa **200.000**; `code` tối đa **50.000**. Vượt thời gian → `timedOut: true`, `completed: false`, nêu rõ. **Không tự thử lại** sau khi đã gửi (bất biến #3): mọi lỗi sau khi gửi trả kết quả/lỗi có kiểu kèm `delivered` (`TIMEOUT`, `FRAME_DETACHED`, `CAPTURE_FAILED`).
11. **Stop**: lớp **ngừng chờ và gỡ debugger** (`attachment.close()`), vì client debugger của tiện ích không được tin cho `Runtime.terminateExecution`; lần gọi sau tự gắn lại. Hủy khi đang serialize cũng gỡ. Trang có thể tự kết thúc đoạn script đồng bộ ở hạn của evaluate.
12. **Serializer thuần** (`core/tools/script-result.ts`, test trên payload ghi lại): vòng lặp, hàm, DOM node, symbol, quá sâu (6), quá nhiều node (5.000), chuỗi quá dài (4.000) được thay bằng nhãn và **nêu tên** trong `omitted` (whitelist nhãn); JSON cắt theo `maxChars`; `value` chỉ khi parse được, ngược lại `text` + `truncated`. Lỗi ném ra trả **như kết quả** (`scriptExceptionOf`, `boundException`, `isTerminated`).
13. **Ký tự vô hình**: `hasInvisibleCode` (`core/tools/script-code.ts`) từ chối code chứa ký tự điều khiển/đổi hướng với `INVALID_ARGUMENT`, để card hiện đúng thứ sẽ chạy.
14. **Biên nhận**: `mechanism: 'script'`, `sensitive: 'script'`, `confirmedByUser: true`, `effect.verdict: 'unattributable'`, tín hiệu `world: <world>`; `data` có `world`, `frameUrl`, `completed`, `ms` (và `timedOut`/`exception`/`omitted`/`truncated` khi có). Không thay thế ngầm (bất biến #4).
15. **Ranh giới/che**: `pageText` của tool đi qua đường sẵn có của lớp (ranh giới `<<<page-content`, che secret đã biết); không tạo cơ chế mới.
16. **Nối agent/tiện ích**: `createAgentSession` thêm `eval` (giữ `handover: true`); `src/agent/tools.ts` bỏ `eval` khỏi `NOT_OFFERED` (giữ `devtools`), nhóm `script: 'acting'`, ẩn `timeoutMs`/`maxChars`, thêm `script` vào `PAGE_ACTIONS`.
17. **Docs/AGENTS**: cập nhật ràng buộc `AGENTS.md` (phiên agent **có** page script luôn hỏi; `devtools` vẫn đóng); thêm `docs/features/page-script.md`, sửa `docs/features/permission-modes.md`, `docs/README.md`; bất biến #11 ở `docs/browser-control/guarantees.md` giữ nguyên (nay được thực thi thật).
18. **Không quyền Chrome mới**: chỉ dùng `chrome.debugger` sẵn có.

## 2. Thay đổi

- `src/browser-control/protocol/schemas.ts` — `ScriptArgsSchema` + `ScriptArgs`.
- `src/browser-control/protocol/results.ts` — `ScriptWorld`, `ScriptData`; `Mechanism` thêm `'script'` (`SensitiveCategory` đã có `'script'`).
- `src/browser-control/protocol/catalogue.ts` — entry tool `script` (mô tả nói rõ luôn hỏi, 5 s, 20.000 ký tự).
- `src/browser-control/core/ports.ts` — `ConfirmRequest.script`.
- `src/browser-control/core/controller.ts` — chỉ lọc `devtools`; cho `eval` qua trong phiên handover.
- `src/browser-control/core/interaction/gate.ts` — `confirmScript` + kiểu `ScriptGateInput`.
- `src/browser-control/core/tools/script.ts` — handler: chọn khung, xác nhận, evaluate, serialize, biên nhận, thông báo.
- `src/browser-control/core/tools/script-result.ts`, `script-code.ts` — hàm thuần (serializer, exception, ký tự vô hình).
- `src/browser-control/core/tools/index.ts` — đăng ký handler `script`.
- `src/agent/tools.ts` — bỏ `eval` khỏi `NOT_OFFERED`; nhóm/ẩn/`PAGE_ACTIONS`.
- `src/extension/agent-session.ts` — thêm `eval` vào capabilities.
- `src/extension/prompt-broker.ts`, `src/ui/protocol.ts` (OpenPrompt) — chuyển tiếp `script`.
- `src/side-panel/Cards.tsx`, `src/test-panel/tabs/PromptsTab.tsx` — hiện script/world.
- `src/ui/locales/{en,zh_CN,zh_TW}.json` — tiêu đề card + chuỗi world.
- `src/background/scenarios/{registry.ts,index.ts}` + `set-v.ts`; `set-g.ts` (G-6.3) — kịch bản.
- `fixtures/pages/v-page-script.html`, `v-frame-parent.html`, `v-frame-child.html` — trang fixture.
- `AGENTS.md`, `docs/features/page-script.md`, `docs/features/permission-modes.md`, `docs/README.md`.

## 3. Kiểm thử

- **Unit (payload CDP ghi lại)**: `src/browser-control/core/__tests__/script-result.test.ts` (serializer/exception/primitive), `script-code.test.ts` (ký tự vô hình), `script-args.test.ts` (schema), dùng `core/__tests__/payloads/script-evaluate.json`.
- **Unit agent**: `src/agent/__tests__/loop.test.ts` (tool `script` trong danh sách, ẩn tham số, `PAGE_ACTIONS`).
- **Scenario set V** (`src/background/scenarios/set-v.ts`; `FixtureSet` thêm `'V'`, `scenarios/index.ts` import): V-1 world/card/biên nhận/che secret; V-2 từ chối/hạn mức/cắt/lỗi/Stop; V-3 main-world trong iframe qua `ref`.
- **Set G**: G-6.3 đổi thành "phiên handover giữ `eval`, bỏ `devtools`".
- **Chạy**: `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`, rồi `pnpm autorun scenarios --args '{"sets":["V"]}'` và `pnpm autorun scenarios --args '{"sets":["G"]}'`.

## 4. Hạn mức chốt

| Hạng mục | Mặc định | Tối đa |
|---|---|---|
| Thời gian chạy | 5.000 ms | 30.000 ms |
| Ký tự kết quả | 20.000 | 200.000 |
| Độ dài `code` | — | 50.000 |
| Chuỗi trong kết quả | 4.000 (báo `string`) | — |
| Độ sâu / số node serialize | 6 / 5.000 | — |
