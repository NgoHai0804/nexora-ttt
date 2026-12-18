# Tasks: Cầu nối MCP cho lớp điều khiển trình duyệt

**Feature**: `specs/013-mcp-bridge` · **Plan**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md) · **Data model**: [data-model.md](./data-model.md) · **Contracts**: [mcp-wire.md](./contracts/mcp-wire.md), [mcp-tools.md](./contracts/mcp-tools.md)

**Input**: Design documents in `specs/013-mcp-bridge/`.

**Tests**: Có — spec yêu cầu FR-044/SC-011: unit, tích hợp bridge thật (Vitest), check trình duyệt chạy tay. Viết test trước phần triển khai tương ứng và xác nhận đỏ trước khi làm xanh.

**Organization**: Theo user story P1 → P2; tests nằm trong từng phase; mọi task ghi rõ tệp.

**Ràng buộc chung**: không sửa `AGENTS.md`, `entrypoints/**`, `src/ui/manifest-permissions.ts`, `wxt.config.ts`, `vitest.config.mts`, `fixtures/` gốc, `mcp-bridge/package.json`, `pnpm-workspace.yaml`; root `package.json` chỉ đổi `devDependencies`; `src/browser-control/**` chỉ đổi `ports.ts`, `gate.ts`, `ask.ts` (cổng host, không đổi protocol); import lớp qua `src/browser-control/index.ts`.

## Phase 1: Setup

- [ ] T001 [P] Thêm `ws` vào `devDependencies` của `package.json` (root) và cập nhật `pnpm-lock.yaml` bằng `pnpm install`; **không** đổi field khác, **không** tạo `mcp-bridge/package.json` hay `pnpm-workspace.yaml` (FR-004, FR-043, plan §4).
- [ ] T002 [P] Tạo cấu trúc thư mục `mcp-bridge/`, `src/mcp/__tests__/`, `src/extension/mcp/`, `src/extension/__tests__/` — không thêm tệp bị file-guard chặn (FR-043, plan §Project Structure).

---

## Phase 2: Foundational (chặn mọi user story)

**Mục tiêu**: cấu hình/lưu trữ MCP, giao thức MCP thuần, bridge Node, dịch vụ kết nối cơ bản; chưa có tab/thẻ/UI riêng.

### Tests (viết trước, đỏ)

- [ ] T003 [P] `src/store/__tests__/mcp.test.ts`: merge `McpSettings.enabled`, `McpSettings.port`, `McpSettings.token` (mặc định tắt, 17897, token sinh base64url 32 byte; giá trị sai → mặc định); `buildMcpConfig` chứa `NEXORA_MCP_PORT`, `NEXORA_MCP_TOKEN`, `NEXORA_EXTENSION_ID` và không có bí mật khác — theo `data-model.md` `McpSettings.enabled`, `.port`, `.token`, `BridgeConfig.NEXORA_MCP_PORT`, `.NEXORA_MCP_TOKEN`, `.NEXORA_EXTENSION_ID` (FR-007, FR-033, FR-034).
- [ ] T004 [P] `src/mcp/__tests__/protocol.test.ts`: `McpJsonRpc.jsonrpc`, `.id`, `.method`, `.params`; `2026-07-28` stateless — `McpRequestMeta.protocolVersion`, `McpRequestMeta.clientCapabilities`, `McpRequestMeta.clientInfo`, `McpDiscoverResult.resultType`, `McpDiscoverResult.supportedVersions`, `McpDiscoverResult.capabilities`, `McpDiscoverResult.ttlMs`, `McpDiscoverResult.cacheScope`, `McpToolsListResult.resultType`, `McpToolsListResult.tools`, `McpToolsListResult.ttlMs`, `McpToolsListResult.cacheScope`, version thiếu/lạ → `-32022` kèm danh sách; legacy `2025-11-25`/`2025-06-18` — `initialize`, bản khác trả `2025-11-25`, gọi tool trước `initialize` → `-32010`, `ping`; method lạ → `-32601`, params sai → `-32602`, JSON sai → `-32700`; `notifications/cancelled` bỏ response (FR-005, contracts/mcp-tools §1, data-model §McpRequestMeta/§McpDiscoverResult/§McpToolsListResult).
- [ ] T005 [P] `src/mcp/__tests__/tools.test.ts`: `McpTool.name` y nguyên layer, `.description`, `.inputSchema` = `argsJsonSchema(spec)`, `.annotations.readOnlyHint` chỉ khi tĩnh; `McpCallResult.resultType` = `'complete'`, `.content` text, `.structuredContent` khi có data, `.isError` khi `ok:false`; tool không có trong `tools/list` → JSON-RPC `-32602`; screenshot có image content, không lặp base64; upload `paths` bị từ chối, >20 tệp/16 MiB bị từ chối; capability `human`/`devtools` không có (FR-006, FR-019, FR-020, FR-021, FR-022, SC-002, contracts/mcp-tools §2..§4).
- [ ] T006 [P] `src/mcp/__tests__/server.test.ts`: nhiều lời gọi đồng thời, id khớp, hủy đúng request theo `McpJsonRpc.id`, đóng socket hủy tất cả, `tools/call` không chờ quá hạn (FR-023, FR-024, contracts/mcp-tools §5).
- [ ] T007 [P] `src/mcp/__tests__/bridge.test.ts` (tích hợp, spawn `node mcp-bridge/index.mjs`): stdio NDJSON; `WireAuthFrame.v`, `.kind`, `.token`, `.extensionId`; `WireAuthOkFrame.kind`/`WireAuthErrorFrame.kind`; `WireRpcFrame.message`; Origin sai/token sai bị từ chối; frame đầu không phải auth bị đóng; frame > 16 MiB bị từ chối; extension chưa kết nối → `-32001` sau ≤ 5 s; EOF stdin → bridge thoát; token không trong log (FR-005, FR-008, FR-009, FR-010, FR-041, contracts/mcp-wire §1..§4).
- [ ] T008 [P] `src/extension/__tests__/mcp-service.test.ts` (phần nền): port giả WebSocket/storage/controller; bật/tắt, đổi port/token, auth, keepalive, backoff 1–30 s, một kết nối, tạo/đóng phiên, trạng thái `McpRuntime.status`/`.error` (FR-010, FR-038, FR-040, data-model §McpRuntime).
- [ ] T009 [P] `src/mcp/__tests__/wire.test.ts`: envelope/parse/limits, frame sai thứ tự, kích thước, origin/extensionId khớp; không chuyển tiếp trước auth (FR-008, FR-041).

### Implementation

- [ ] T010 [P] `src/store/mcp.ts`: `McpSettings`, `DEFAULT_MCP` (`enabled:false`, `port:17897`, `token:''`), `mergeMcpSettings`; `mcpStorage` (`nexora.mcp`, local), `mcpRuntimeStorage` (`nexora.mcp.runtime`, session) với `McpRuntime.status`, `.error`, `.sharedTabs`, `SharedTab.tabId`, `.title`, `.url`; `newMcpToken`/`ensureMcpToken`/`regenerateMcpToken`; `buildMcpConfig` — theo `data-model.md` `McpSettings.enabled`, `.port`, `.token`, `McpRuntime.status`, `.error`, `.sharedTabs`, `SharedTab.tabId`, `.title`, `.url` (FR-007, FR-016, FR-033..FR-036).
- [ ] T011 [P] `src/mcp/wire.ts`: kiểu/guard cho `WireAuthFrame.v`, `.kind`, `.token`, `.extensionId`, `WireAuthOkFrame.v`, `.kind`, `WireAuthErrorFrame.v`, `.kind`, `.error`, `WireRpcFrame.v`, `.kind`, `.message`, `WireControlFrame.v`, `.kind`; hằng `MAX_MESSAGE_BYTES`/`AUTH_TIMEOUT_MS`/`CONNECT_WAIT_MS`/`PING_INTERVAL_MS`/`DEAD_MS` — theo `data-model.md` `WireAuthFrame.token`, `.extensionId`, `WireRpcFrame.message`, `WireControlFrame.kind` (FR-008, FR-041).
- [ ] T012 [P] `src/mcp/protocol.ts`: `McpJsonRpc.jsonrpc`, `.id`, `.method`, `.params`, `.error`; hằng phiên bản `2026-07-28`/`2025-11-25`/`2025-06-18`; `McpRequestMeta.protocolVersion`, `McpRequestMeta.clientCapabilities`, `McpRequestMeta.clientInfo`; `McpDiscoverResult.resultType`, `McpDiscoverResult.supportedVersions`, `McpDiscoverResult.capabilities`, `McpDiscoverResult.ttlMs`, `McpDiscoverResult.cacheScope`; `McpToolsListResult.resultType`, `McpToolsListResult.tools`, `McpToolsListResult.ttlMs`, `McpToolsListResult.cacheScope`; `initializeResult` (legacy), `errorResponse`, `parseMessage`, `isRequest`, `isNotification`, mã lỗi `-32700/-32600/-32601/-32602/-32001/-32010/-32022` — theo `data-model.md` `McpJsonRpc.jsonrpc`, `.id`, `.method`, `.params`, `.error`, `McpRequestMeta.protocolVersion`, `McpDiscoverResult.supportedVersions`, `McpToolsListResult.tools` (FR-005, contracts/mcp-tools §1).
- [ ] T013 [P] `src/mcp/tools.ts`: `listTools(session)` → `McpToolsListResult.tools` (`McpTool.name`, `.description`, `.inputSchema`, `.annotations.readOnlyHint`) theo thứ tự tất định; `callTool(session, name, args, signal)` → `McpCallResult.resultType`, `.content`, `.structuredContent`, `.isError`; tool không có trong danh sách → JSON-RPC `-32602`; screenshot image content không lặp base64; tool hợp lệ lỗi → `isError: true` — theo `data-model.md` `McpToolsListResult.tools`, `McpTool.name`, `.description`, `.inputSchema`, `.annotations.readOnlyHint`, `McpCallResult.resultType`, `.content`, `.structuredContent`, `.isError` (FR-006, FR-019, FR-020, FR-021, FR-022).
- [ ] T014 `src/mcp/server.ts`: vòng đời MCP `2026-07-28` (stateless: `McpRequestMeta.protocolVersion`, `server/discover` → `McpDiscoverResult`, `tools/list`/`tools/call`, không `initialize`/`ping`) và legacy (`initialize`/`notifications/initialized`/`ping`, lỗi `-32010`); `McpJsonRpc.id`/`.method`, in-flight `AbortController`, `notifications/cancelled`, gọi `callTool`, chỉ capability `tools`, `serverInfo` (name/version), `-32022` cho phiên bản lạ, giới hạn; phụ thuộc T011–T013 (FR-001, FR-005, FR-023, FR-024, FR-041).
- [ ] T015 [P] `mcp-bridge/index.mjs`: Node ESM + `ws`; đọc `NEXORA_MCP_PORT`, `NEXORA_MCP_TOKEN`, `NEXORA_EXTENSION_ID`; bind `127.0.0.1` (không `0.0.0.0`, lỗi cổng rõ); Origin + auth; một extension; chuyển tiếp `WireRpcFrame.message`; ping/pong; giới hạn 16 MiB; `-32001` sau 5 s; EOF → thoát; log stderr không token — theo `data-model.md` `BridgeConfig.NEXORA_MCP_PORT`, `.NEXORA_MCP_TOKEN`, `.NEXORA_EXTENSION_ID`, `WireAuthFrame.v`, `.kind`, `.token`, `.extensionId`, `WireAuthOkFrame.v`, `.kind`, `WireAuthErrorFrame.v`, `.kind`, `.error`, `WireRpcFrame.v`, `.kind`, `.message`, `WireControlFrame.v`, `.kind` (FR-002, FR-008, FR-009, FR-010, FR-041, contracts/mcp-wire §1..§4).
- [ ] T016 `src/extension/mcp/service.ts` (nền): đọc `mcpStorage`, bảo đảm token (`ensureMcpToken()` nếu rỗng), mở WebSocket, gửi auth, nhận `auth_ok`, ping 20 s, reconnect backoff + alarm `mcp-reconnect` (0,5 phút), tạo/đóng phiên layer với cấu hình MCP, cập nhật `McpRuntime.status`/`.error`; phụ thuộc T010–T015 (FR-002, FR-010, FR-013, FR-038, FR-039, FR-040, FR-041).
- [ ] T017 `src/extension/index.ts` (nền): khởi động `McpService` sau `RunManager`, thêm `chrome.alarms.onAlarm` xử lý `mcp-reconnect`, xử lý `MCP_REQUEST` (kiểm `sender.id`) và thêm `nexora.mcp`/`nexora.mcp.runtime` vào delete-all; phụ thuộc T016 (FR-036, FR-040, data-model §MCP_REQUEST).

**Checkpoint**: nền tảng sẵn sàng — kết nối/xác thực, giao thức MCP, bridge, lưu trữ/trạng thái chạy được; chưa có tab/thẻ/UI.

---

## Phase 3: User Story 1 — Kết nối MCP client và đọc trang (Priority: P1) 🎯 MVP

**Goal**: người dùng bật MCP, copy cấu hình, MCP client thấy tool và đọc/điều hướng tab do MCP mở.

**Independent Test**: với cấu hình copy ra, client gọi `initialize`/`tools/list` rồi `tabs open`/`navigate` + `snapshot`/`read`/`screenshot`; tool lạ/token sai bị từ chối đúng cách.

### Tests for US1

- [ ] T018 [P] [US1] `src/extension/__tests__/mcp-connection.test.ts`: bật MCP → auth → phiên layer mới (không chờ `initialize`); `server/discover`/`tools/list`/`tools/call` qua WebSocket giả với cả client `2026-07-28` (stateless) và legacy `initialize`; token sai/Origin sai → lỗi xác thực + trạng thái Settings; gọi khi extension chưa sẵn → lỗi rõ; audit của controller có bản ghi cho lời gọi MCP với args đã che và không có token — theo `data-model.md` `McpSettings.enabled`, `.port`, `.token`, `McpRuntime.status`, `.error` (FR-001, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, FR-038).
- [ ] T019 [P] [US1] `src/options/__tests__/mcp-section.test.tsx`: bật/tắt, hiển thị cổng/token che, Copy cấu hình đúng, trạng thái `off/waiting/connected/error` và lỗi; token không hiện trong DOM mặc định — theo `data-model.md` `McpSettings.enabled`, `.port`, `.token`, `McpRuntime.status`, `.error` (FR-033..FR-037, SC-001).

### Implementation for US1

- [ ] T020 [US1] `src/extension/mcp/service.ts` (MCP server): nối `src/mcp/server.ts` vào WebSocket đã xác thực, chuyển `WireRpcFrame.message` hai chiều, xử lý đóng/abort, tạo session layer sau `auth_ok` với `core + selector + vision + eval + files`, `uploadSources:['attachments']`, `handover:true`, `confirmTimeoutMs:Infinity`, `boundary:{labels:AGENT_LABELS}`, `reveal:false`; giữ audit tự động của lớp cho mọi lời gọi; phụ thuộc T016 (FR-001, FR-005, FR-006, FR-013, FR-019, FR-020, FR-021, FR-022, FR-023, FR-024, FR-025).
- [ ] T021 [US1] `src/extension/index.ts` + `src/extension/mcp/service.ts`: đảm bảo service khởi động lại sau SW restart khi `enabled`, trạng thái `waiting`/`error` chính xác, không kết nối khi tắt — theo `data-model.md` `McpSettings.enabled`, `McpRuntime.status`, `.error` (FR-003, FR-010, FR-038..FR-040).
- [ ] T022 [US1] `src/options/McpSection.tsx` + `src/options/App.tsx`: mục Settings → MCP với bật/tắt, cổng, token (ẩn/hiện/sao chép/tạo mới), Copy cấu hình, trạng thái; khi bật lần đầu hoặc bấm Copy cấu hình nếu token rỗng thì sinh token (`ensureMcpToken()`); dùng `useStorage` với `mcpStorage`/`mcpRuntimeStorage`; điều khiển dùng component chung, có nhãn trợ năng/bàn phím — theo `data-model.md` `McpSettings.enabled`, `.port`, `.token`, `McpRuntime.status`, `.error` (FR-033..FR-037).
- [ ] T023 [P] [US1] `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`: khoá `settings.nav.mcp`, `settings.mcp.*`, trạng thái/lỗi/nút Copy/token; cập nhật `src/ui/__tests__/catalogues.test.ts` nếu cần — bốn catalogue (FR-036, SC-010).
- [ ] T024 [US1] `src/background/checks/mcp-bridge.ts` + `src/background/checks/index.ts`: check autorun dùng `McpServer`/`tools` thật với phiên test extension trên tab thật và transport MCP giả lập; ca `snapshot`/`read`/`screenshot` + tab do MCP mở; đăng ký tên `mcp-bridge` (FR-044, SC-011).
- [ ] T025 [P] [US1] `docs/features/mcp-bridge.md` (phần cơ bản: giới thiệu, cài đặt, kết nối, tool, giới hạn) và link tạm từ `docs/README.md`; chi tiết đầy đủ ở US5 (FR-042).

**Checkpoint**: US1 hoạt động độc lập — MCP client kết nối, thấy đúng tool, đọc/điều hướng tab do nó mở.

---

## Phase 4: User Story 2 — Chia sẻ tab hiện có (Priority: P1)

**Goal**: người dùng chia sẻ/bỏ chia sẻ tab từ side panel và Settings; MCP chỉ thấy/thao tác tab trong phiên; viền sáng báo trang đang bị điều khiển.

**Independent Test**: mở hai tab, chia sẻ một tab, MCP chỉ đọc/click tab đó; bỏ chia sẻ/đóng tab → lỗi tab ngoài phiên; tab MCP tự mở tự thuộc phiên.

### Tests for US2

- [ ] T026 [P] [US2] `src/extension/__tests__/mcp-tabs.test.ts`: chia sẻ/bỏ chia sẻ/khôi phục theo `SharedTab.tabId`, `.title`, `.url`, `McpRuntime.sharedTabs`; tab đóng/biến mất bị gỡ; tab http(s)/blocked; tab do MCP mở tự thêm; không tự gắn lại tab ngoài phiên (FR-014, FR-015, FR-016, FR-017, data-model §SharedTab).
- [ ] T027 [P] [US2] `src/extension/__tests__/border.test.ts` (bổ sung): MCP bật viền khi acting, tắt khi ngắt/tắt tab; screenshot `around` ẩn viền; không con trỏ; `pageBorder` tắt → không vẽ (FR-026).
- [ ] T028 [P] [US2] `src/side-panel/__tests__/mcp-tab-toggle.test.tsx`: trạng thái tab hiện tại, gửi `mcp-share-tab`/`mcp-unshare-tab`, disabled khi MCP tắt — theo `data-model.md` `McpPanelState.sharedTabs` (FR-015, FR-035).

### Implementation for US2

- [ ] T029 [US2] `src/extension/mcp/tabs.ts`: `shareTab`/`unshareTab`/`restoreSharedTabs`/`tabClosed`; lưu `SharedTab.tabId`, `.title`, `.url` vào `McpRuntime.sharedTabs`; kiểm tra http(s)/blocked qua `session.share`; gọi `border.mcpTabsChanged` — theo `data-model.md` `McpRuntime.sharedTabs`, `SharedTab.tabId`, `.title`, `.url` (FR-014, FR-015, FR-016, FR-017). Phụ thuộc T016.
- [ ] T030 [US2] `src/extension/mcp/service.ts`: dùng `onTabJoined(tabId, how)` cho `opened`/`page-opened`; `chrome.tabs.onRemoved` gỡ tab; tắt MCP xóa danh sách/nhả tab; expose `share/unshare` cho panel/options (FR-014, FR-016, FR-040).
- [ ] T031 [US2] `src/extension/border.ts`: thêm phạm vi MCP (`mcpConnected`, `mcpTabsChanged`, `mcpDisconnected`, `#wanted` cho MCP) và `src/extension/mcp/call.ts`: `read`/`snapshot`/`find` → `flash('scan')`; `screenshot` → `cleanScreenshotArgs` + `around` + `flash('screenshot')`; `scroll`/`navigate` → `flash`; tool khác → `acting`; không `cursor`/`layerPort`/`tabsCue` — theo `plan.md §1.12` (FR-026).
- [ ] T032 [US2] `src/ui/protocol.ts` + `src/extension/run-manager.ts`: thêm `mcp-share-tab`/`mcp-unshare-tab`, `mcp`/`mcp_prompt_open`/`mcp_prompt_closed` (prompt ở US3), field `mcp` trong `snapshot`, `McpPanelState.enabled`/`.status`/`.error`/`.sharedTabs`/`.prompts`; `RunManager.handle` uỷ quyền lệnh MCP — theo `data-model.md` `McpPanelState.enabled`, `.status`, `.error`, `.sharedTabs`, `.prompts` (FR-035, contracts/mcp-tools §7).
- [ ] T033 [US2] `src/side-panel/McpTabToggle.tsx` + `src/side-panel/App.tsx` + `src/side-panel/state.ts`: hiển thị nút chia sẻ/bỏ chia sẻ tab hiện tại và trạng thái từ snapshot/event `mcp` (FR-035, contracts/mcp-tools §7).
- [ ] T034 [US2] `src/options/McpSection.tsx`: danh sách tab đã chia sẻ + bỏ chia sẻ qua `MCP_REQUEST` `{ type, op:'unshare-tab', tabId }` — theo `data-model.md` `McpPanelState.sharedTabs`, `MCP_REQUEST.type`, `.op`, `.tabId` (FR-015, FR-035, contracts/mcp-tools §8).
- [ ] T035 [P] [US2] `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`: khoá chia sẻ tab/viền/trạng thái tab (FR-036).
- [ ] T036 [US2] `src/background/checks/mcp-bridge.ts`: thêm ca chia sẻ/bỏ chia sẻ, tab ngoài phiên, tab MCP tự mở (FR-014, FR-015, FR-016, FR-017, SC-011).

**Checkpoint**: US2 độc lập — chỉ tab được chia sẻ và tab MCP tự mở bị chạm; viền sáng đúng.

---

## Phase 5: User Story 3 — Quyền ghi và thẻ duyệt (Priority: P1)

**Goal**: thao tác ghi theo Ask/Auto + site rule; thẻ duyệt MCP trong side panel + badge; thanh toán/cấp quyền/prompt luôn là bước người dùng; MCP không đổi policy.

**Independent Test**: Ask → thẻ chờ, chưa gửi; Duyệt/Từ chối đúng; Auto/site Allow tự chạy; site Ask vẫn hỏi; payment/grant/prompt dialog trả `USER_STEP`; script theo policy; hủy/ngắt rút thẻ.

### Tests for US3

- [ ] T037 [P] [US3] `src/extension/__tests__/layer-routing.test.ts`: `ConfirmRequest.sessionId`, `AskRequest.sessionId` chọn đúng route MCP khi tab cùng thuộc hội thoại; route agent/test panel giữ nguyên khi không có sessionId — theo `data-model.md` `ConfirmRequest.sessionId`, `AskRequest.sessionId` (FR-028, plan §1.10).
- [ ] T038 [P] [US3] `src/extension/__tests__/mcp-prompts.test.ts`: mở/chờ/trả lời `McpPrompt.id`, `.tabId`, `.category`, `.action`, `.target`, `.site`, `.canRemember`, `.openedAt`; approve/decline/approve-remember → `permissions.allow(site)`; badge; hủy/ngắt/tắt → rút thẻ; không timeout tự động — theo `data-model.md` `McpPrompt.id`, `.tabId`, `.category`, `.action`, `.target`, `.site`, `.canRemember`, `.openedAt` (FR-028, FR-029, FR-030, FR-031, contracts/mcp-tools §6).
- [ ] T039 [P] [US3] `src/side-panel/__tests__/mcp-cards.test.tsx`: thẻ MCP riêng (không transcript), tiêu đề cố định từ i18n, trả lời gửi `mcp-answer`, badge không auto-open — theo `data-model.md` `McpPrompt.category`, `.action`, `.target`, `.canRemember`, `McpPanelState.prompts` (FR-028, FR-029, SC-003).
- [ ] T040 [P] [US3] `src/extension/__tests__/mcp-service.test.ts` (bổ sung): Ask/Auto/site Ask/site Allow, `pay/grant/prompt` → `USER_STEP`, `script`/`upload` theo policy, MCP không đổi mode/site rule/capability; hủy lời gọi rút thẻ (FR-027, FR-028, FR-029, FR-030, FR-031, FR-032, SC-003).

### Implementation for US3

- [ ] T041 [US3] `src/browser-control/core/ports.ts`: thêm `ConfirmRequest.sessionId` và `AskRequest.sessionId`; `core/interaction/gate.ts` + `core/tools/ask.ts` điền `ctx.session.id` — theo `data-model.md` `ConfirmRequest.sessionId`, `AskRequest.sessionId` (FR-028, plan §1.10).
- [ ] T042 [US3] `src/extension/layer.ts`: `PromptRoute.ownsSession?(sessionId)` + `pick(tabId, sessionId)` ưu tiên route theo phiên; route agent/test panel giữ nguyên (FR-028).
- [ ] T043 [US3] `src/extension/mcp/prompts.ts`: `McpPromptHost` (`confirm`/`answer`/`withdrawAll`/`userPrompt`) + badge `chrome.action`; phát `mcp_prompt_open`/`mcp_prompt_closed`; `approve-remember` gọi `permissions.allow`; `ask` trả cancel — theo `data-model.md` `McpPrompt.id`, `.tabId`, `.category`, `.action`, `.target`, `.site`, `.frameHost`, `.destinationHost`, `.intent`, `.reason`, `.canRemember`, `.script`, `.openedAt` (FR-028, FR-029, FR-030, FR-031, contracts/mcp-tools §6).
- [ ] T044 [US3] `src/extension/mcp/service.ts`: cấu hình `decideWrite` đọc `defaultMode` tại thời điểm hỏi, `confirmTimeoutMs: Infinity`, `askTimeoutMs: 300000`, `urlPolicy.blocked`; đăng ký route MCP `ownsSession`; `permissions.onBlockedChange` cập nhật session; rút thẻ khi đóng phiên (FR-027, FR-028, FR-029, FR-030, FR-031, FR-032, FR-040).
- [ ] T045 [US3] `src/side-panel/McpCards.tsx` + `src/side-panel/state.ts` + `src/side-panel/App.tsx` + `src/ui/protocol.ts`: lệnh `mcp-answer`, event `mcp_prompt_open`/`mcp_prompt_closed`, `snapshot.mcp` chứa `McpPanelState.prompts`; trả lời thẻ (FR-029, FR-035, contracts/mcp-tools §7).
- [ ] T046 [P] [US3] `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`: tiêu đề thẻ submit/delete/upload/script/action, nhãn Duyệt/Từ chối/Cho phép site, trạng thái chờ/`USER_STEP` (FR-036).
- [ ] T047 [US3] `src/background/checks/mcp-bridge.ts`: thêm ca thẻ Ask/Auto, Duyệt/Từ chối, hủy, script/upload policy, payment/grant/prompt `USER_STEP` (FR-027, FR-028, FR-029, FR-030, FR-031, FR-032, SC-003, SC-011).
- [ ] T048 [US3] `src/side-panel/App.tsx` + `McpTabToggle.tsx`: badge/không auto-open, thẻ hiện khi đóng/mở panel, trạng thái rỗng (FR-029, FR-035).

**Checkpoint**: US3 độc lập — thao tác ghi đúng chính sách, thẻ duyệt/badge/hủy hoạt động; không có đường MCP tự duyệt.

---

## Phase 6: User Story 4 — Vòng đời, một client, khôi phục (Priority: P2)

**Goal**: một client; ngắt/tắt nhả tab; SW restart tạo phiên mới, ref cũ bị từ chối, tab khôi phục; token rotation đóng kết nối cũ.

**Independent Test**: client thứ hai bị từ chối; tắt/ngắt nhả tab/thẻ; restart service worker → kết nối lại ≤ 60 s, ref cũ lỗi có kiểu, tab khôi phục; token mới đóng kết nối cũ.

### Tests for US4

- [ ] T049 [P] [US4] `src/extension/__tests__/mcp-service.test.ts` (bổ sung): một kết nối, ngắt/tắt nhả tab + rút thẻ + abort; SW restart → `McpSettings.enabled`/`.port`/`.token` đọc lại, alarm, phiên mới, `SharedTab.tabId` còn mở được khôi phục, ref cũ không khôi phục; token rotation/port change đóng kết nối — theo `data-model.md` `McpSettings.enabled`, `.port`, `.token`, `McpRuntime.sharedTabs`, `SharedTab.tabId` (FR-012, FR-038, FR-039, FR-040, SC-005, SC-006, SC-007).
- [ ] T050 [P] [US4] `src/mcp/__tests__/bridge.test.ts` (bổ sung): kết nối extension thứ hai bị từ chối/không có phiên; bridge giữ stdio khi extension mất, `-32001`; EOF/close; log không token (FR-012, FR-038, contracts/mcp-wire §2/§3).

### Implementation for US4

- [ ] T051 [US4] `src/extension/mcp/tabs.ts` + `src/extension/mcp/service.ts`: khôi phục tab khi phiên mới, bỏ tab không còn mở/http(s)/bị chặn; xóa khi đóng trình duyệt/tải lại (storage.session) — theo `data-model.md` `McpRuntime.sharedTabs`, `SharedTab.tabId`, `.title`, `.url` (FR-016, FR-039).
- [ ] T052 [US4] `src/extension/mcp/service.ts`: một kết nối (bridge thứ hai cùng cổng không bind được và báo lỗi; kết nối extension thứ hai bị bridge từ chối khi kết nối cũ còn sống); đóng/abort/thẻ/tab/border đúng khi ngắt, tắt, đổi token/cổng; alarm tạo/xóa theo `enabled` (FR-012, FR-040, SC-005, SC-007).
- [ ] T053 [US4] `src/extension/index.ts` + `src/extension/mcp/service.ts`: SW restart (`alarms`, storage session), `delete-all` xóa `nexora.mcp` + runtime, không giữ token trong log; trạng thái `waiting`/`error` sau restart (FR-038, FR-039, FR-040, SC-006).
- [ ] T054 [US4] `src/options/McpSection.tsx`: nút tạo token mới (đóng kết nối cũ), đổi cổng, Copy cấu hình cập nhật ngay; trạng thái lỗi hành động được — theo `data-model.md` `McpSettings.port`, `.token`, `McpRuntime.status`, `.error` (FR-033, FR-034, Edge Cases).
- [ ] T055 [P] [US4] `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`: trạng thái reconnect/lỗi token/cổng/client thứ hai (FR-037).
- [ ] T056 [US4] `src/background/checks/mcp-bridge.ts` + `quickstart.md`: ca restart/token rotation/second client (kiểm tra tay theo quickstart vì SW/Chrome), ghi kết quả (FR-044, SC-011).

**Checkpoint**: US4 độc lập — vòng đời bền, không dùng ref cũ, không rò token/tab.

---

## Phase 7: User Story 5 — Cấu hình, tài liệu và giới hạn repo (Priority: P2)

**Goal**: hoàn thiện Settings MCP, tài liệu, privacy, quickstart; xác nhận không thêm quyền/cảnh báo; ghi chú maintainer cho file-guard.

**Independent Test**: bật/đổi cổng/token/copy cấu hình; tài liệu đúng; bốn ngôn ngữ; `permission-warnings` đạt; không sửa tệp maintainer.

- [ ] T057 [US5] `docs/features/mcp-bridge.md`: viết đầy đủ cài đặt, cấu hình, tool/capability, tab, thẻ duyệt, hủy, giới hạn, xử lý lỗi, lưu ý npm/bridge maintainer (FR-042).
- [ ] T058 [US5] `docs/README.md`, `docs/browser-control/overview.md`, `docs/out-of-scope.md`, `PRIVACY.md`: thêm mục lục, bỏ "chưa có MCP"/out-of-scope, nói rõ dữ liệu chỉ qua bridge localhost; **không** sửa `AGENTS.md` — ghi issue/ghi chú maintainer (FR-042).
- [ ] T059 [US5] `src/options/DataSection`/`src/extension/run-manager.ts`: delete-all xóa `nexora.mcp`/`nexora.mcp.runtime`; kiểm tra token/cấu hình không còn sau xóa (FR-036, FR-040).
- [ ] T060 [P] [US5] `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`: rà toàn bộ chuỗi MCP (Settings, panel, thẻ, lỗi) đủ bốn catalogue; `catalogues.test.ts` xanh (FR-036, SC-010).
- [ ] T061 [US5] `quickstart.md` (spec) + `src/background/checks/mcp-bridge.ts`: chạy tay `pnpm autorun mcp-bridge`, `pnpm autorun permission-warnings`, ghi kết quả; không sửa `fixtures/` gốc/`autorun.mjs` (FR-044, SC-009, SC-011).
- [ ] T062 [US5] Ghi chú/issue maintainer cho `AGENTS.md`, `mcp-bridge/package.json`, `pnpm-workspace.yaml` (file-guard); xác nhận PR không chứa tệp bị chặn; `src/options/licences.ts` không đổi (FR-042, FR-043).

**Checkpoint**: US5 hoàn tất — cấu hình/tài liệu/privacy đầy đủ, không vi phạm file-guard.

---

## Phase 8: Polish & Cross-Cutting

- [ ] T063 [P] Chạy `pnpm prettier --check .`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`; sửa mọi lỗi; xác nhận `ws` chỉ ở `devDependencies`, bundle extension không chứa bridge (FR-004, SC-009, SC-010).
- [ ] T064 [P] Soát bảo mật: token không trong log/URL/audit; Origin/token; che bí mật; upload `paths` bị chặn; không `devtools`/`human`; không auto-approve; message > 16 MiB bị từ chối (FR-007, FR-008, FR-011, FR-020, FR-031, FR-032, FR-041, SC-004, SC-009).
- [ ] T065 [P] Soát bất biến/import: `src/browser-control/**` chỉ đổi 3 tệp host-port; không import ra ngoài; `src/side-panel`/`src/options` không import agent/extension; test panel `sensitive` giữ nguyên (FR-045, SC-009).
- [ ] T066 [P] Kiểm tra hiệu năng/giới hạn: p95 bridge overhead < 50 ms, reconnect ≤ 60 s, nhả tab ≤ 5 s theo quickstart; ghi kết quả (SC-006, SC-007, SC-008).
- [ ] T067 [P] Kiểm tra data model/contract drift: `checklists/requirements.md` + `checklists/mcp-readiness.md` được review độc lập (người review tick, agent không tick mục phán đoán); không tự đặt `approved_by` (gate).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: bắt đầu ngay; T001/T002 độc lập.
- **Foundational (Phase 2)**: phụ thuộc Phase 1; **chặn mọi user story**. T003–T009 (tests) trước T010–T017 (implementation) theo từng nhóm; T016 phụ thuộc T010–T015; T017 phụ thuộc T016.
- **US1 (Phase 3)**: sau Phase 2; T018–T019 test trước T020–T025.
- **US2 (Phase 4)**: sau Phase 2 + US1 (cần service/kết nối); T026–T028 test trước T029–T036.
- **US3 (Phase 5)**: sau Phase 2 + US1 (cần phiên/call); T037–T040 test trước T041–T048.
- **US4 (Phase 6)**: sau US1–US3 (cần tab/thẻ/transport); T049–T050 test trước T051–T056.
- **US5 (Phase 7)**: sau US1–US4; T057–T062.
- **Polish (Phase 8)**: sau US1–US5; T063–T067.

### User Story Dependencies

- **US1 (P1)**: độc lập sau Phase 2 — MVP.
- **US2 (P1)**: phụ thuộc US1 cho phiên/kết nối; không phụ thuộc US3.
- **US3 (P1)**: phụ thuộc US1; độc lập với US2 (có thể làm song song sau US1).
- **US4 (P2)**: phụ thuộc US1–US3 để kiểm vòng đời đầy đủ.
- **US5 (P2)**: phụ thuộc US1–US4 để tài liệu/kiểm tra đúng.

### Trong mỗi story

- Tests viết trước, chạy đỏ, rồi triển khai; task implementation cùng tệp phải chạy tuần tự (không [P]).
- Tệp khác nhau có thể [P]; cùng tệp (`src/extension/mcp/service.ts`, `src/options/McpSection.tsx`, locales) không [P].

### Parallel Opportunities

- Setup: T001/T002.
- Foundational tests: T003–T009 (khác tệp); implementation T010–T013, T015 (khác tệp) sau test tương ứng; T014 sau T011–T013; T016/T017 sau.
- US1: T018/T019 song song; T023/T025 song song; T020→T021→T022/T024 tuần tự theo phụ thuộc.
- US2: T026–T028 song song; T035 song song với T029–T034; T029→T030→T031/T032→T033/T034.
- US3: T037–T040 song song; T041→T042→T043→T044/T045; T046/T047/T048 sau.
- US4: T049/T050 song song; T051→T052→T053→T054; T055/T056 sau.
- US5: T057/T058/T060 song song; T059/T061/T062 tuần tự.

## Parallel Example: US1

```text
T018 test kết nối/xác thực + T019 test Settings MCP
T023 locales + T025 docs cơ bản
```

## Implementation Strategy

### MVP First (US1)

1. Phase 1 + Phase 2 (nền tảng).
2. Phase 3 (US1) — kết nối, tools/list, đọc trang, Settings cơ bản.
3. Dừng, chạy test + `pnpm autorun mcp-bridge` ca đọc trang.

### Incremental Delivery

1. US1 → kiểm tra đọc trang.
2. US2 → kiểm tra chia sẻ tab/viền.
3. US3 → kiểm tra thẻ duyệt/quyền.
4. US4 → kiểm tra vòng đời/khôi phục.
5. US5 → tài liệu/config đầy đủ; Polish.

## Notes

- Mọi task triển khai phải dẫn chiếu entity/field ở `data-model.md` khi chạm dữ liệu có ràng buộc (đã ghi trong task).
- Không tự tick checklist phán đoán hay đặt `approved_by`; chỉ tick mục kiểm chứng được kèm bằng chứng (test/build/check).
- Không sửa tệp maintainer/file-guard; bridge npm manifest là bước riêng — ghi issue (T062).
- Chạy `pnpm` (không npm/yarn); dùng `corepack pnpm` nếu cần.
