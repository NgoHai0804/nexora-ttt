# Data Model: Cầu nối MCP cho lớp điều khiển trình duyệt

**Feature**: `specs/013-mcp-bridge` · **Ngày**: 2026-12-18

Đây là nguồn chuẩn cho tên trường và ràng buộc của feature này. Phần lớn thực thể nằm trong bộ nhớ service worker hoặc `chrome.storage`; không có IndexedDB mới.

## Entity: McpSettings (`chrome.storage.local`, khóa `nexora.mcp`)

Cấu hình người dùng quản lý trong Settings → MCP; sống qua lần khởi động lại trình duyệt.

| Trường | Kiểu | Ràng buộc | Mặc định | Ghi chú |
|---|---|---|---|---|
| `enabled` | boolean | `true`/`false` | `false` | Bật/tắt cầu nối MCP |
| `port` | number (integer) | 1..65535 | `17897` | Cổng WebSocket loopback của bridge |
| `token` | string | base64url của 32 byte ngẫu nhiên; rỗng trước khi được tạo | `''` | Tạo bởi `ensureMcpToken()`; đổi bởi `regenerateMcpToken()`; không log |

- Merge khi đọc: `enabled` không phải boolean → `false`; `port` không phải số nguyên trong 1..65535 → `17897`; `token` không phải string → `''`.
- Nguồn: `src/store/mcp.ts` (`McpSettings`, `DEFAULT_MCP`, `mergeMcpSettings`, `newMcpToken`, `ensureMcpToken`, `regenerateMcpToken`).

## Entity: McpRuntime (`chrome.storage.session`, khóa `nexora.mcp.runtime`)

Trạng thái tạm của phiên MCP để Settings hiển thị và để khôi phục tab chia sẻ sau khi service worker restart; `chrome.storage.session` tự xóa khi đóng trình duyệt/tải lại tiện ích.

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `status` | enum | `'off' \| 'waiting' \| 'connected' \| 'error'` | `waiting` = đang bật, chưa có bridge; `error` kèm `error` |
| `error` | string? | tối đa ~500 ký tự, không chứa token | Thông điệp lỗi thân thiện |
| `sharedTabs` | `SharedTab[]` | mảng, không trùng `tabId` | Tab đang chia sẻ cho MCP |

### Entity: SharedTab (`McpRuntime.sharedTabs`)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `tabId` | number | tab còn tồn tại trong `chrome.tabs` | Nguồn khôi phục |
| `title` | string | từ `chrome.tabs.Tab.title ?? ''` | Hiển thị ở Settings |
| `url` | string | URL http(s) của tab | Hiển thị; không log qua bridge |

## Entity: BridgeConfig (môi trường tiến trình `mcp-bridge/index.mjs`)

| Biến môi trường | Kiểu | Ràng buộc | Mặc định | Ghi chú |
|---|---|---|---|---|
| `NEXORA_MCP_PORT` | string số | số nguyên 1..65535 | `17897` | Bridge bind `127.0.0.1:<port>` |
| `NEXORA_MCP_TOKEN` | string | không rỗng; trùng `McpSettings.token` | (bắt buộc) | Không nhận qua argv |
| `NEXORA_EXTENSION_ID` | string | id 32 ký tự `a`–`p` của Chrome extension | (bắt buộc) | Origin phải là `chrome-extension://<id>` |

- Hằng số: `MAX_MESSAGE_BYTES = 16 * 1024 * 1024`; `AUTH_TIMEOUT_MS = 5000`; `CONNECT_WAIT_MS = 5000`; `PING_INTERVAL_MS = 20000`; `DEAD_MS = 60000`.
- Nguồn: `mcp-bridge/index.mjs`, contract `contracts/mcp-wire.md`.

## Entity: WireAuthFrame (WebSocket giữa bridge và extension)

Mọi frame là JSON text; auth là frame đầu tiên extension gửi sau khi mở socket.

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `v` | number | `1` | Phiên bản envelope |
| `kind` | string | `'auth'` | |
| `token` | string | base64url của 32 byte; trùng `McpSettings.token` | Không trên URL |
| `extensionId` | string | 32 ký tự `a`–`p`; trùng `chrome.runtime.id` | Origin phải là `chrome-extension://<id>` |

- Bridge trả `WireAuthOkFrame` hoặc `WireAuthErrorFrame`; sai/không gửi trong 5 s → đóng.
- Origin WebSocket bắt buộc `Origin: chrome-extension://$NEXORA_EXTENSION_ID`.

### Entity: WireAuthOkFrame

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `v` | number | `1` | |
| `kind` | string | `'auth_ok'` | Sau Origin + token hợp lệ |

### Entity: WireAuthErrorFrame

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `v` | number | `1` | |
| `kind` | string | `'auth_error'` | Bridge đóng socket sau đó |
| `error` | string | ngắn, không chứa token | Hiển thị ở Settings |

## Entity: WireRpcFrame

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `v` | number | `1` | |
| `kind` | string | `'rpc'` | |
| `message` | object | JSON-RPC 2.0 hợp lệ; frame ≤ 16 MiB | Chuyển tiếp hai chiều sau auth |

## Entity: WireControlFrame (ping/pong)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `v` | number | `1` | |
| `kind` | string | `'ping' \| 'pong'` | Mỗi bên gửi ping mỗi 20 s; pong đáp lại ping |

- Frame không hợp lệ/không đúng thứ tự → đóng kết nối (bridge) hoặc bỏ qua và đóng (extension); không chuyển tiếp trước khi auth.

## Entity: McpJsonRpc

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `jsonrpc` | `'2.0'` | bắt buộc | |
| `id` | string \| number | bắt buộc với request; không có với notification | Khóa in-flight/cancel |
| `method` | string | `2026-07-28`: `server/discover`, `tools/list`, `tools/call`, `notifications/cancelled`; legacy: thêm `initialize`, `notifications/initialized`, `ping` | Khác → `-32601` |
| `params` | object? | `tools/call` cần `{ name: string, arguments?: object, _meta? }`; `cancelled` cần `{ requestId, reason? }`; `initialize` legacy cần `{ protocolVersion, capabilities, clientInfo }`; `2026-07-28` mang `_meta` (xem `McpRequestMeta`) | Sai cấu trúc → `-32602` |
| `error` | `{ code, message, data? }` | Mã: `-32700`, `-32600`, `-32601`, `-32602`, `-32001` (bridge), `-32010` (legacy chưa initialize), `-32022` (phiên bản không hỗ trợ) | Lỗi tool đi trong `result.isError` |

- Phiên bản hỗ trợ: hiện hành `2026-07-28` (stateless), legacy `2025-11-25`, `2025-06-18`; bản khác → `-32022` kèm `data.supportedVersions`.
- `2026-07-28`: không có `initialize`/phiên giao thức; `server/discover` bắt buộc; `ping` đã bỏ; mỗi request khai `McpRequestMeta.protocolVersion`.
- Legacy: `initialize` phải xong trước `tools/list`/`tools/call`; nếu không → `-32010`; bản client xin không hỗ trợ → trả `2025-11-25`.
- Nguồn: `src/mcp/protocol.ts`, `contracts/mcp-tools.md`.

## Entity: McpRequestMeta (chỉ `2026-07-28`)

Các khóa trong `params._meta` của từng request (không phải entity lưu trữ).

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `protocolVersion` | string | khóa `io.modelcontextprotocol/protocolVersion`; phải là `2026-07-28` hoặc bản trong danh sách hỗ trợ | Thiếu/không hỗ trợ → `-32022` |
| `clientCapabilities` | object | khóa `io.modelcontextprotocol/clientCapabilities` | Ghi nhận, không mở capability ngoài phiên |
| `clientInfo` | `{ name: string, version?: string }?` | khóa `io.modelcontextprotocol/clientInfo` | Chỉ để hiển thị/log (không log token) |

## Entity: McpDiscoverResult (trả cho `server/discover`, `2026-07-28`)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `resultType` | string | `'complete'` | Bắt buộc ở `2026-07-28` |
| `supportedVersions` | string[] | `['2026-07-28','2025-11-25','2025-06-18']` | Thứ tự cố định |
| `capabilities` | object | `{ tools: { listChanged: false } }` | Không resources/prompts/logging |
| `_meta` | object | `{ 'io.modelcontextprotocol/serverInfo': { name: 'nexora', version } }` | Version từ manifest |
| `ttlMs` | number | `0` | Không cache lâu (thay đổi theo bản tiện ích) |
| `cacheScope` | string | `'private'` | Không chia sẻ cache qua ngữ cảnh khác |

## Entity: McpToolsListResult (trả cho `tools/list`, `2026-07-28`)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `resultType` | string | `'complete'` | |
| `tools` | `McpTool[]` | đúng thứ tự tất định của catalogue/lớp | |
| `ttlMs` | number | `0` | |
| `cacheScope` | string | `'private'` | |

- Legacy `tools/list` chỉ trả `{ tools }` (không bắt buộc các trường 2026).

## Entity: McpPrompt (thẻ duyệt MCP)

Hiện trong side panel, không gắn với hội thoại chat.

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | string | duy nhất trong phiên | Khóa trả lời |
| `tabId` | number | tab thuộc phiên MCP | |
| `category` | enum | `'submit' \| 'delete' \| 'upload' \| 'script'` (cộng `'action'` khi policy `always`) | Từ `ConfirmRequest.category` |
| `action` | string | từ `ConfirmRequest.action` | |
| `target` | string | từ `ConfirmRequest.target` | |
| `origin` | string | từ `ConfirmRequest.origin` | Không hiển thị thô nếu không cần |
| `site` | string | từ `ConfirmRequest.site` (đã chuẩn hoá bởi `siteOf`) | Ghi nhớ khi `approve-remember` |
| `frameHost` | string? | chỉ khi khác site | |
| `destinationHost` | string? | chỉ khi khác site | |
| `intent` | string? | từ `ConfirmRequest.intent` | |
| `reason` | string | từ `ConfirmRequest.reason` | |
| `canRemember` | boolean | từ `ConfirmRequest.canRemember`; false trên site Ask/script | |
| `script` | `{ code: string; world: 'main' \| 'isolated' }?` | chỉ category `script` | |
| `openedAt` | string ISO | thời điểm mở | |

- Không timeout tự động; chỉ rút khi `answer`, MCP hủy, WS đóng, tắt MCP, hoặc phiên đóng.
- Badge đếm số `McpPrompt` đang mở (rỗng khi 0).
- Nguồn: `src/extension/mcp/prompts.ts`, `src/ui/protocol.ts`.

## Entity: ConfirmRequest / AskRequest (bổ sung cổng host)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `sessionId` | string? | id phiên layer (`Session.id`, ví dụ `s12`) khi host là extension | Thêm vào `src/browser-control/core/ports.ts`; gate/ask điền `ctx.session.id`; không thuộc protocol request |

- `PromptRoute.ownsSession?(sessionId: string): boolean` chọn route theo phiên trước khi xét `owns(tabId)`.
- Nguồn: `src/browser-control/core/ports.ts`, `core/interaction/gate.ts`, `core/tools/ask.ts`, `src/extension/layer.ts`.

## Entity: McpTool (định nghĩa tool trong `tools/list`)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `name` | string | đúng tên trong `TOOL_SPECS`; duy nhất | Không tiền tố |
| `description` | string | từ `ToolSpec.description` | |
| `inputSchema` | object JSON Schema | từ `argsJsonSchema(spec)`; có `type: 'object'` | Đã có test protocol |
| `annotations.readOnlyHint` | boolean? | `true` chỉ khi `spec.readOnly === true`; bỏ khi `readOnly` là hàm hoặc false | `tabs` là hàm → bỏ |

- Tập tool = `session.listTools()` (available + capability của phiên).
- Nguồn: `src/mcp/tools.ts`, `src/browser-control/protocol/catalogue.ts`.

## Entity: McpCallResult (kết quả `tools/call`)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `resultType` | string | `'complete'` | Bắt buộc ở `2026-07-28`; legacy có thể bỏ |
| `content` | array | ≥ 1 phần tử; `text` (`{ type: 'text', text: string }`) luôn có; `screenshot` thành công thêm `image` (`{ type: 'image', data: base64, mimeType: 'image/png' }`) | Thứ tự: text rồi image (hoặc text + image) |
| `structuredContent` | any JSON? | `Result.data` khi có (bất kỳ giá trị JSON nào); với `screenshot` bỏ trường `base64` | Không bắt buộc |
| `isError` | boolean | `true` khi `Result.ok === false` | Lỗi tool, không phải lỗi JSON-RPC |

- `Result` gốc (không đổi): `{ ok, error?, receipt?, page?, pageError?, pending?, data?, text }`.
- Nguồn: `src/mcp/tools.ts`, `src/browser-control/protocol/results.ts`.

## Entity: McpPanelState (trạng thái panel nhận từ worker)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `enabled` | boolean | từ `McpSettings.enabled` | |
| `status` | enum | như `McpRuntime.status` | |
| `error` | string? | như `McpRuntime.error` | |
| `sharedTabs` | `SharedTab[]` | như `McpRuntime.sharedTabs` | Để side panel biết tab hiện tại có được chia sẻ không |
| `prompts` | `McpPrompt[]` | mảng thẻ đang mở | Side panel vẽ thẻ |

- Gửi trong `PanelEvent` `snapshot` (trường `mcp`) và cập nhật qua event `mcp`, `mcp_prompt_open`, `mcp_prompt_closed`.
- Nguồn: `src/ui/protocol.ts`, `src/side-panel/state.ts`.

## Entity: MCP_REQUEST (message từ options tới worker)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `type` | `'nexora.mcp'` | hằng `MCP_REQUEST` | Kiểm `sender.id === chrome.runtime.id` |
| `op` | `'unshare-tab'` | chỉ hỗ trợ giá trị này ở bản này | |
| `tabId` | number | tab đang chia sẻ | Bỏ chia sẻ |

- Phản hồi `{ ok: true }` hoặc `{ ok: false, error }`.
- Nguồn: `src/ui/protocol.ts`, `src/extension/index.ts`.

## State chuyển trạng thái kết nối (McpService)

| Sự kiện | Từ | Sang | Tác động |
|---|---|---|---|
| `enabled=true`, có token | `off` | `waiting` | Tạo alarm, mở WS |
| `auth_ok` | `waiting` | `connected` | Tạo phiên layer mới, khôi phục tab, đăng ký prompt route, viền sáng |
| WS đóng/lỗi khi còn `enabled` | `connected` | `waiting`/`error` | Hủy lời gọi, rút thẻ, đóng phiên, nhả tab, lên lịch reconnect |
| WS đóng khi `enabled=false` | mọi | `off` | Dừng alarm, xóa tab chia sẻ/badge |
| Đổi `port`/`token` | mọi | `waiting` (nếu enabled) | Đóng socket cũ, tạo alarm/WS mới |
| SW restart khi `enabled=true` | — | `waiting` | Đọc `nexora.mcp`, tạo alarm, mở WS; tab lấy từ `nexora.mcp.runtime` |
