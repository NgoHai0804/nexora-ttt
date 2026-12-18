# Contract: công cụ MCP, quyền và UI (tools, policy, panel)

**Feature**: `specs/013-mcp-bridge` · **Ngày**: 2026-12-18

Hợp đồng này mô tả những gì MCP client thấy (capabilities, tools, kết quả, lỗi, hủy, quyền) và những gì extension phơi ra cho UI (panel/options). Nó dùng đúng protocol của lớp (`src/browser-control/protocol/**`), không thêm tool hay tham số cho lớp.

## 1. MCP server capabilities

- Server identity: `{ name: "nexora", version: "<version manifest của extension>" }` — ở `2026-07-28` nằm trong `_meta["io.modelcontextprotocol/serverInfo"]` của `server/discover`/kết quả; ở legacy là `serverInfo` của `initialize`.
- `capabilities`: `{ tools: { listChanged: false } }` — **không** `resources`, **không** `prompts`, **không** `logging`/`experimental`.
- Phiên bản giao thức: hiện hành **`2026-07-28`** (stateless) và tương thích ngược `2025-11-25`, `2025-06-18` (handshake).
- `2026-07-28`:
  - Không có `initialize`, `notifications/initialized`, `ping`, phiên giao thức. Mỗi request mang `_meta` `io.modelcontextprotocol/protocolVersion` (phải là `2026-07-28` hoặc bản hỗ trợ), `io.modelcontextprotocol/clientCapabilities`, `io.modelcontextprotocol/clientInfo` (tùy chọn); thiếu/sai phiên bản → JSON-RPC error `-32022` kèm `data.supportedVersions`.
  - `server/discover` (bắt buộc) trả `{ resultType: "complete", supportedVersions: ["2026-07-28","2025-11-25","2025-06-18"], capabilities, _meta: { "io.modelcontextprotocol/serverInfo": { name, version } }, ttlMs: 0, cacheScope: "private" }`.
  - `ping` → `-32601` (đã bỏ khỏi giao thức).
- Legacy `2025-11-25`/`2025-06-18`: `initialize` (trả đúng bản client xin nếu hỗ trợ, ngược lại trả `2025-11-25`), `notifications/initialized`, `ping` (`{ result: {} }`), `tools/list`, `tools/call`, `notifications/cancelled`; `tools/list`/`tools/call` trước `initialize` → `-32010 Not initialized`.
- Chung: method không hỗ trợ → `-32601`; JSON sai → `-32700`; request sai cấu trúc/params sai kiểu → `-32600`/`-32602`; tool không có trong `tools/list` (kể cả capability tắt) → `-32602`; tham số tool sai → kết quả tool `isError: true` (theo MCP). Tool hủy → `notifications/cancelled` `{ requestId, reason? }`.

## 2. `tools/list`

- `2026-07-28`: trả `{ resultType: "complete", tools: McpTool[], ttlMs: 0, cacheScope: "private" }`. Legacy: `{ tools: McpTool[] }`.
- Thứ tự `tools` tất định theo catalogue/lớp (2026-07-28 yêu cầu thứ tự xác định để cache prompt).
- `tools: McpTool[]` lấy từ `session.listTools()` của phiên MCP (available + capability):
  - `name`: y hệt tên tool của lớp (`snapshot`, `find`, `read`, `screenshot`, `console`, `network`, `resource`, `script`, `click`, `set`, `fill_form`, `type`, `press`, `hover`, `scroll`, `wait`, `navigate`, `tabs`, `upload`, `handle_dialog` — theo catalogue hiện tại, đã lọc capability).
  - `description`: y hệt `ToolSpec.description`.
  - `inputSchema`: `argsJsonSchema(spec)` (zod → JSON Schema, `type: "object"`).
  - `annotations`: `{ readOnlyHint: true }` chỉ khi `spec.readOnly === true` (tĩnh); bỏ khi `readOnly` là hàm (`tabs`) hoặc `false`.
- Không có `nextCursor` (danh sách nhỏ, cố định theo phiên).
- Không gọi tool nào khác ngoài các tên trên.

## 3. Capability của phiên MCP

| Capability | Bật | Tool thêm vào danh sách |
|---|---|---|
| `core` | luôn | `snapshot`, `find`, `read`, `screenshot`, `console`, `network`, `resource`, `click`, `set`, `fill_form`, `type`, `press`, `hover`, `scroll`, `wait`, `navigate`, `tabs`, `handle_dialog` |
| `selector` | có | (target `selector` trong các tool trên) |
| `vision` | có | (target `point` trong các tool trên; screenshot luôn ở `core`) |
| `eval` | có | `script` |
| `files` | có | `upload` — chỉ `attachments` (bytes/base64), **không** `paths` |
| `human` | **không** | `ask_user` không có trong danh sách |
| `devtools` | **không** | bị `handover: true` chặn (không có tool nào dùng) |

- Cấu hình cố định: `uploadSources: ['attachments']`, `handover: true`, `confirmTimeoutMs: Infinity`, `askTimeoutMs: 300_000`, `boundary: { labels: AGENT_LABELS }`.
- `reveal: async () => false` — MCP không tự kích hoạt/đưa cửa sổ lên trước; tab vẫn được mở theo cơ chế của lớp, người dùng thấy viền sáng khi nhìn tab.

## 4. `tools/call`

- Params: `{ name: string, arguments?: object, _meta? }` (`_meta` chỉ `2026-07-28`, xem `mcp-tools §1`).
- Kiểm tra `name` có trong `tools/list` trước; không có (kể cả capability tắt) → JSON-RPC error `-32602` (không gọi `session.call`).
- Tool hợp lệ: gọi `session.call(name, arguments ?? {}, { signal })`.
- Ánh xạ `Result`:

| `Result` của lớp | Kết quả MCP |
|---|---|
| `ok: true`, tool khác `screenshot` | `{ resultType: "complete", content: [{ type: "text", text: result.text }], structuredContent?: result.data, isError: false }` |
| `ok: true`, `screenshot` | `{ resultType: "complete", content: [text, { type: "image", data: <base64 không data URI>, mimeType: "image/png" }], structuredContent?: result.data bỏ base64, isError: false }` (structured giữ `mimeType`, `width`, `height`, `scale`, `origin`) |
| `ok: false` (mọi mã của lớp cho tool hợp lệ: `INVALID_ARGUMENT`, `CAPABILITY_DISABLED`, `NEEDS_USER`, `USER_STEP`, `CANCELLED`, `TAB_NOT_IN_SESSION`, ...) | `{ resultType: "complete", content: [{ type: "text", text: result.text }], structuredContent?: result.data, isError: true }` — giữ mã và thông điệp lỗi |
| lỗi JSON-RPC (parse/method/params sai cấu trúc, tool không có trong danh sách) | JSON-RPC error response, không phải `tools/call` result |

- `resultType: "complete"` bắt buộc ở `2026-07-28`; legacy có thể bỏ (giữ cũng được) — implementation luôn thêm để đơn giản.
- `structuredContent` chỉ có khi `result.data !== undefined`, có thể là bất kỳ giá trị JSON nào; không chứa base64 ảnh screenshot.
- `pending`/`receipt`/`page` của lớp nằm trong `result.text` (đã có ở lớp); không thêm định dạng riêng.
- `tools/call` không tự bọc lại nội dung trang; ranh giới untrusted + che bí mật đã được `Session.call` áp dụng.

## 5. Hủy và chạy đồng thời

- `notifications/cancelled` với `requestId`: extension tìm lời gọi đang chạy theo `id`, gọi `AbortController.abort()`. Nếu chưa gửi input → lớp ném `CANCELLED`; nếu đã gửi → lớp không gửi lại; extension **không gửi response** cho request đã hủy (theo MCP).
- Nhiều `tools/call` đồng thời: mỗi request một `AbortController`/id; lớp khóa theo tab; tab khác chạy song song; không có trạng thái chia sẻ ngoài phiên layer.
- Khi WS đóng/tắt/đổi token/cổng: hủy mọi lời gọi đang chạy, rút mọi thẻ, kết thúc phiên. Trong lúc chưa có extension, bridge trả `-32001` (xem `mcp-wire.md`).

## 6. Quyền ghi và thẻ duyệt

- Chính sách: `decideWrite(question) => Permissions.decide(defaultMode, question)`; `defaultMode` đọc từ Settings tại thời điểm hỏi (Ask mặc định, Auto khi người dùng đặt); site rule (`allow`/`ask`/`block`) như agent:
  - `ask` (mặc định hoặc site `ask`): `confirmGate` gọi `UserPrompt.confirm(request)` → `McpPromptHost` mở `McpPrompt` trong side panel; thao tác chờ tới khi người dùng trả lời (không timeout tự động) hoặc lời gọi bị hủy/phiên đóng.
  - `auto` hoặc site `allow`: tự chạy, biên nhận có `allowedBy: 'auto' | 'site-rule'`.
  - site `block`: `urlPolicy.blocked` chặn (`URL_NOT_ALLOWED`) như lớp hiện có.
  - `pay`/`grant`/hộp thoại `prompt`: lớp trả `USER_STEP` (không có thẻ Approve; MCP nhận lỗi tool `isError: true` kèm mã `USER_STEP` và chi tiết trong `result.text`).
  - `script` (`eval`): Ask/site Ask hỏi thẻ; Auto/site Allow chạy; `canRemember: false` (không có nút "luôn cho phép" cho script).
- `McpPromptHost`:
  - `answer(promptId, 'approve' | 'approve-remember' | 'decline')`: `approve-remember` chỉ có hiệu lực khi `canRemember && site`; gọi `permissions.allow(site)`; trả `ConfirmAnswer` cho lớp; `answer` trả `false` nếu thẻ không còn mở (đã trả lời/rút) và câu trả lời muộn không có tác dụng; nhiều panel chỉ câu trả lời đến trước thắng.
  - `withdrawAll()` khi phiên đóng/tắt/socket đóng; `signal` abort khi lời gọi bị MCP hủy → rút thẻ, trả `decline`.
  - `userPrompt().ask` luôn trả `{ outcome: 'cancel' }` (tool `ask_user` không có trong phiên).
- Không lời gọi MCP nào thay đổi: `PermissionMode`, site rule, `urlPolicy`, capability, `handover`. Chỉ người dùng đổi trong Settings/thẻ duyệt (Allow on this site).

## 7. Panel protocol (`src/ui/protocol.ts`)

- `PanelCommand` thêm:
  - `{ type: 'mcp-share-tab'; tabId: number }`
  - `{ type: 'mcp-unshare-tab'; tabId: number }`
  - `{ type: 'mcp-answer'; promptId: string; answer: unknown }`
- `PanelEventBody` thêm:
  - `{ type: 'mcp'; mcp: McpPanelState }` — gửi cho mọi connection khi trạng thái đổi (bật/tắt, status, sharedTabs, prompts).
  - `{ type: 'mcp_prompt_open'; prompt: McpPrompt }`
  - `{ type: 'mcp_prompt_closed'; id: string; outcome: string }`
  - `snapshot` thêm trường `mcp: McpPanelState` để panel mở sau có ngay trạng thái.
- `McpPanelState`: `{ enabled: boolean; status: 'off' | 'waiting' | 'connected' | 'error'; error?: string; sharedTabs: SharedTab[]; prompts: McpPrompt[] }` (xem `data-model.md`).
- Side panel:
  - `McpTabToggle`: hiển thị trạng thái chia sẻ của tab hiện tại; bấm gửi `mcp-share-tab` hoặc `mcp-unshare-tab`; disabled/không có khi MCP tắt.
  - `McpCards`: vẽ `mcp` prompts bằng kiểu thẻ hiện có (Fixed titles từ i18n, không lấy tiêu đề từ trang); trả lời gửi `mcp-answer`; không nằm trong transcript hội thoại.
- Badge: `chrome.action.setBadgeText({ text: n > 0 ? String(n) : '' })`, màu nổi bật; cập nhật khi thẻ mở/đóng, tắt khi MCP tắt/phiên đóng.

## 8. Options (`src/options/McpSection.tsx`)

- Đọc `mcpStorage` (`nexora.mcp`) và `mcpRuntimeStorage` (`nexora.mcp.runtime`).
- Điều khiển:
  - Bật/tắt (`enabled`), mặc định tắt.
  - Cổng (`port`): nhập số 1..65535; giá trị sai không lưu, hiện lỗi; lưu lại tạo kết nối mới.
  - Token: che mặc định, nút hiện/copy, nút tạo token mới (`regenerateMcpToken()`); tạo token mới khi đang kết nối làm đóng kết nối cũ (worker nghe storage).
  - Copy cấu hình MCP: `navigator.clipboard.writeText(buildMcpConfig(...))`; nút cập nhật theo port/token/extension id hiện tại; xác nhận đã sao chép.
  - Trạng thái: bản đồ `off`/`waiting`/`connected`/`error` + `error` nếu có, kèm gợi ý hành động.
  - Tab đã chia sẻ: danh sách `sharedTabs` (tiêu đề/url), nút bỏ chia sẻ gửi `{ type: MCP_REQUEST, op: 'unshare-tab', tabId }`.
- `MCP_REQUEST = 'nexora.mcp'`: worker kiểm `sender.id === chrome.runtime.id`; trả `{ ok: true }` hoặc `{ ok: false, error }`.
- Mọi nhãn mới có ở bốn catalogue (`en`, `zh_CN`, `zh_TW`, `vi`); test catalogue bắt buộc.
- Không thêm quyền Chrome; không chứa token/khoá nào khác trong cấu hình copy.

## 9. Không đổi so với protocol hiện có

- `src/browser-control/protocol/**` (request/result schemas, tool catalogue) **không đổi**.
- Thêm duy nhất vào cổng host của lớp: `ConfirmRequest.sessionId?: string`, `AskRequest.sessionId?: string` trong `src/browser-control/core/ports.ts` (không phải protocol; gate/ask điền `ctx.session.id`).
- Test panel giữ chính sách `sensitive`; agent và hội thoại hiện có giữ nguyên luồng và giao diện ngoài phần thêm nút/chia sẻ MCP.
