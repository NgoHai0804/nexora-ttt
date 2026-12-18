# Contract: dây nối MCP ↔ bridge ↔ extension (wire)

**Feature**: `specs/013-mcp-bridge` · **Ngày**: 2026-12-18

Hợp đồng này mô tả ba đoạn: MCP client ↔ bridge (stdio), extension ↔ bridge (WebSocket loopback), và cấu hình xác thực. Nó không thêm tool hay quyền nào; mọi nghĩa giao thức MCP nằm ở extension (`contracts/mcp-tools.md`).

## 1. MCP client ↔ bridge (stdio)

- Transport: stdio theo MCP (`2026-07-28` và legacy `2025-11-25`/`2025-06-18`): mỗi message JSON-RPC 2.0 là **một dòng** NDJSON trên stdin/stdout; không có newline bên trong; log chỉ ra stderr.
- Bridge không viết gì khác ra stdout ngoài message MCP.
- Bridge trả lời `ping` của MCP client **legacy** trực tiếp (`{ jsonrpc, id, result: {} }`) — `2026-07-28` đã bỏ `ping`; client `2026-07-28` gửi `ping` nhận `-32601`.
- Các message khác (`server/discover`, `tools/list`, `tools/call`, `notifications/cancelled`; với client legacy thêm `initialize`, `notifications/initialized`, `ping`) được chuyển nguyên vẹn tới extension qua WebSocket; response quay lại stdout. Bridge không hiểu/không phân tích `_meta` hay nội dung MCP.
- Giới hạn: một dòng tối đa `MAX_MESSAGE_BYTES = 16 MiB`; dòng vượt quá → trả lỗi JSON-RPC (nếu parse được) hoặc log và bỏ, không crash. EOF trên stdin → đóng WebSocket và thoát.
- Khi **chưa có extension** kết nối (hoặc extension vừa mất kết nối): request chờ tối đa `CONNECT_WAIT_MS = 5000 ms` rồi nhận JSON-RPC error:
  ```json
  { "jsonrpc": "2.0", "id": 1, "error": { "code": -32001, "message": "Nexora extension is not connected. Open Chrome and enable MCP in Settings → MCP." } }
  ```
  Không lưu/xếp hàng request quá 5 s; không tự chạy lại. Notification (không id) bị bỏ nếu chưa có extension.

## 2. Cấu hình bridge (env)

| Biến | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `NEXORA_MCP_PORT` | không | `17897` | Cổng WebSocket; bridge chỉ bind `127.0.0.1` |
| `NEXORA_MCP_TOKEN` | có | — | Token do extension sinh; so khớp với `McpSettings.token`; không nhận qua argv |
| `NEXORA_EXTENSION_ID` | có | — | Id extension; Origin WebSocket phải là `chrome-extension://<id>` |

Cấu hình Copy cấu hình MCP tạo ra (mẫu cho client dùng `mcpServers`; tài liệu giải thích cách đổi tên khóa theo client):

```json
{
  "mcpServers": {
    "nexora": {
      "command": "npx",
      "args": ["-y", "nexora-mcp"],
      "env": {
        "NEXORA_MCP_PORT": "17897",
        "NEXORA_MCP_TOKEN": "<token>",
        "NEXORA_EXTENSION_ID": "<chrome.runtime.id>"
      }
    }
  }
}
```

- Token không xuất hiện trên URL, không trong log/argv; bridge từ chối khởi động nếu thiếu token/extension id hoặc cổng không hợp lệ, hoặc không bind được cổng.
- Bridge chỉ phục vụ **một** extension tại một thời điểm: kết nối extension mới bị từ chối nếu kết nối cũ còn sống; kết nối mới được nhận khi kết nối cũ đã đóng hoặc quá `DEAD_MS = 60000` ms không hoạt động. (Một MCP client tại một thời điểm được bảo đảm ở phía extension: chỉ một tiến trình bridge được phục vụ; cầu nối thứ hai nhận lỗi từ extension/không có phiên.)

## 3. Extension ↔ bridge (WebSocket loopback)

- URL: `ws://127.0.0.1:<port>`; bridge bind `127.0.0.1` (không `0.0.0.0`). Extension chủ động mở socket.
- Kiểm Origin khi upgrade: phải đúng `chrome-extension://$NEXORA_EXTENSION_ID`; nếu thiếu/sai → HTTP 403/từ chối.
- Mọi frame là JSON text có `v` và `kind`:

```jsonc
// 1) Extension → bridge, FRAME ĐẦU TIÊN (trong AUTH_TIMEOUT_MS = 5000 ms)
{ "v": 1, "kind": "auth", "extensionId": "abcdef...", "token": "<base64url>" }

// 2) Bridge → extension
{ "v": 1, "kind": "auth_ok" }
// hoặc
{ "v": 1, "kind": "auth_error", "error": "Invalid token" }   // rồi đóng

// 3) Sau xác thực: chuyển tiếp JSON-RPC hai chiều
{ "v": 1, "kind": "rpc", "message": { "jsonrpc": "2.0", "id": 1, "method": "tools/list" } }
{ "v": 1, "kind": "rpc", "message": { "jsonrpc": "2.0", "id": 1, "result": { "tools": [] } } }

// 4) Keepalive
{ "v": 1, "kind": "ping" }
{ "v": 1, "kind": "pong" }
```

- Trước `auth_ok`: mọi frame không phải `auth` (hoặc `auth` sai) bị bridge từ chối và đóng; extension không gửi `rpc` trước `auth_ok`; extension coi `auth_error`/timeout là lỗi xác thực và không thử lại ngay với cùng token cho tới lần kết nối sau (backoff).
- Giới hạn frame `MAX_MESSAGE_BYTES = 16 MiB` hai chiều; frame vượt hoặc JSON sai → đóng kết nối có kiểm soát.
- Keepalive: mỗi bên gửi `ping` mỗi `PING_INTERVAL_MS = 20000 ms`; trả `pong` ngay; nếu `DEAD_MS = 60000 ms` không nhận được bất kỳ frame nào → coi kết nối chết, đóng.
- Khi WS đóng: extension đóng phiên layer/tab/thẻ; bridge giữ phiên stdio với MCP client và tiếp tục chờ extension (request rơi vào quy tắc `-32001` ở mục 1).
- Khi bridge nhận EOF stdin: đóng WS (close code 1000) và thoát; extension nhận đóng và chuyển sang `waiting` (nếu còn bật) rồi kết nối lại theo backoff khi có bridge.

## 4. Lỗi và trạng thái

| Tình huống | Bên phát hiện | Kết quả |
|---|---|---|
| Thiếu/sai env bridge | bridge | In stderr, thoát mã khác 0 |
| Cổng bị chiếm | bridge | In stderr, thoát mã khác 0 |
| Origin sai / token sai | bridge | Từ chối/đóng; extension hiển thị lỗi "xác thực" ở Settings |
| Token bị tạo mới khi đang kết nối | extension | Đóng socket, đóng phiên, kết nối lại với token mới |
| Extension tắt MCP | extension | Đóng socket, dừng alarm, xóa tab chia sẻ/badge |
| Service worker bị Chrome tắt | Chrome | Socket đóng; alarm `mcp-reconnect` đánh thức và kết nối lại; phiên layer mới; tab khôi phục từ `nexora.mcp.runtime` |
| MCP client gọi khi extension chưa kết nối | bridge | JSON-RPC error `-32001` sau tối đa 5 s |
| MCP client hủy lời gọi | extension | `AbortController.abort()`; không gửi response cho id đã hủy |
| Message quá lớn | cả hai | Từ chối/đóng, có log không chứa nội dung/token |

## 5. Vòng đời kết nối (tóm tắt)

1. Người dùng bật MCP → extension tạo/lấy token, tạo alarm, mở WebSocket tới `127.0.0.1:<port>`.
2. Extension gửi `auth`; bridge kiểm Origin + token; trả `auth_ok`.
3. Extension tạo phiên layer MCP mới cho kết nối này (khôi phục tab đã chia sẻ nếu có), bắt đầu ping, trạng thái `connected`. Phiên layer gắn với kết nối bridge — `2026-07-28` không có phiên giao thức.
4. MCP client `2026-07-28` gửi `server/discover` / `tools/list` / `tools/call` (mang `_meta` protocolVersion); client legacy gửi `initialize` → `notifications/initialized` rồi `tools/list` / `tools/call`. Extension trả kết quả tương ứng (`server/discover`/`tools/list`/`tools/call` có `resultType: "complete"` và `ttlMs`/`cacheScope` cho hai lệnh list/discover khi là `2026-07-28`).
5. Client đóng (EOF) hoặc người dùng tắt MCP → đóng WS; extension đóng phiên, thu hồi thẻ, nhả tab; bridge thoát theo client.
