# Quickstart: kiểm chứng cầu nối MCP

**Feature**: `specs/013-mcp-bridge` · **Ngày**: 2026-12-18

Hướng dẫn chạy để chứng minh feature hoạt động đầu-cuối. Không chứa mã cài đặt.

## Điều kiện trước

- Node 24 LTS, pnpm 10.34.7 (`corepack pnpm` nếu pnpm toàn cục khác phiên bản).
- `pnpm install` đã chạy (sau khi thêm `ws` vào `devDependencies` của root).
- `pnpm install-chrome` đã cài Chrome for Testing.
- Một MCP client hỗ trợ transport `stdio` (Claude Desktop, Claude Code, Cursor, ...) và giao thức MCP `2026-07-28` hoặc bản legacy `2025-11-25`/`2025-06-18` để kiểm tra tay cuối cùng.
- Trong giai đoạn phát triển khi maintainer chưa thêm `mcp-bridge/package.json`/publish npm: chạy bridge cục bộ bằng `node mcp-bridge/index.mjs` trong cấu hình MCP client thay cho `npx -y nexora-mcp` (cùng env).

## 1. Kiểm thử đơn vị và tích hợp (CI + local)

```powershell
pnpm prettier --check .
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

Kỳ vọng: tất cả đạt. Các nhóm test mới:

- `src/mcp/__tests__/protocol.test.ts`: `2026-07-28` stateless (`_meta` protocolVersion, `server/discover`, `resultType`, `ttlMs`/`cacheScope`, không `initialize`/`ping`); legacy `2025-11-25`/`2025-06-18` (`initialize`, `ping`, bản khác → `2025-11-25`, gọi tool trước `initialize` → `-32010`); phiên bản lạ → `-32022` kèm danh sách; method lạ (`-32601`), params sai (`-32602`), JSON sai (`-32700`), `notifications/cancelled`.
- `src/mcp/__tests__/tools.test.ts`: `tools/list` khớp `session.listTools()` + `argsJsonSchema` + tên y nguyên theo thứ tự tất định, có `resultType`/`ttlMs`/`cacheScope`; `screenshot` trả image content không lặp base64; `ok: false` → `isError: true`; tool không có trong danh sách → JSON-RPC `-32602`; upload `paths` bị từ chối; capability `human`/`devtools` không có.
- `src/mcp/__tests__/server.test.ts`: nhiều lời gọi đồng thời, id khớp, hủy đúng request, đóng socket hủy tất cả.
- `src/mcp/__tests__/bridge.test.ts` (tích hợp, spawn bridge thật): MCP client giả lập stdio ↔ bridge (`node mcp-bridge/index.mjs`) ↔ extension WebSocket giả lập; xác thực Origin/token, frame đầu không phải auth bị đóng, message > 16 MiB bị từ chối, extension chưa kết nối → `-32001` sau ≤ 5 s, EOF stdin → bridge thoát, log không chứa token.
- `src/extension/__tests__/mcp-service.test.ts`: bật/tắt, đổi port/token, một kết nối, reconnect/backoff, tạo/đóng phiên, khôi phục tab từ `chrome.storage.session`, rút thẻ/nhả tab khi ngắt.
- `src/extension/__tests__/mcp-prompts.test.ts`, `mcp-tabs.test.ts`, `layer-routing.test.ts`, `border.test.ts`: thẻ duyệt + badge, chia sẻ/khôi phục tab, định tuyến prompt theo `sessionId`, viền sáng MCP không con trỏ.
- `src/store/__tests__/mcp.test.ts`: merge cấu hình, token, `buildMcpConfig`.
- `src/ui/__tests__/catalogues.test.ts` và test side-panel/options mới: bốn catalogue đủ khoá, thẻ MCP, nút copy/chia sẻ.

Chạy riêng một nhóm:

```powershell
pnpm vitest run src/mcp src/extension/__tests__
```

## 2. Kiểm tra trình duyệt (autorun, chạy tay)

```powershell
pnpm autorun mcp-bridge
pnpm autorun permission-warnings
```

Kỳ vọng:

- `mcp-bridge`: `McpServer` + ánh xạ tool thật với phiên test extension trên tab thật (transport MCP giả lập trong worker) đi qua các ca đọc trang (`snapshot`/`read`), mở tab, chia sẻ/bỏ chia sẻ, thẻ duyệt Ask/Auto, hủy, tab ngoài phiên bị từ chối.
- `permission-warnings`: không có cảnh báo cài đặt mới (không thêm quyền Chrome).

## 3. Kiểm tra tay với MCP client thật

1. Build và nạp tiện ích: `pnpm build`, rồi nạp `dist/` unpacked trong Chrome.
2. Mở **Settings → MCP**:
   - xác nhận công tắc đang tắt; bật MCP;
   - xác nhận cổng mặc định `17897` (đổi được), token hiển thị/che, trạng thái chuyển **đang chờ bridge**;
   - bấm **Copy cấu hình MCP**; nếu đang phát triển cục bộ, đổi `"command": "npx"` + `"args": ["-y","nexora-mcp"]` thành `"command": "node"` + `"args": ["<đường dẫn tuyệt đối>/mcp-bridge/index.mjs"]` (giữ nguyên `env`).
3. Dán cấu hình vào ứng dụng MCP client của bạn (khóa `mcpServers`; client khác có thể dùng tên khác cho danh sách server). Khởi động/tải lại MCP client để nó spawn bridge.
4. Trong Chrome, mở hai tab http(s). Trong **side panel**, bấm nút chia sẻ tab cho **một** tab; tab xuất hiện ở Settings → MCP.
   - Yêu cầu client gọi `tabs list`: chỉ thấy tab đã chia sẻ (và tab MCP tự mở), tab kia được nêu ngoài phiên.
   - Gọi `snapshot`/`read` trên tab đã chia sẻ: thấy nội dung trang; gọi `screenshot`: client nhận ảnh PNG.
   - Thử `upload` với `paths` (đường dẫn đĩa): bị từ chối; với `attachments` base64: được phép theo schema lớp.
5. Ở chế độ **Ask** (mặc định), yêu cầu client bấm một nút gửi/xóa (hoặc gọi `script`):
   - thấy thẻ duyệt trong side panel + badge trên icon extension; chưa có gì được gửi tới trang;
   - bấm **Duyệt** → thao tác chạy; thử lại và bấm **Từ chối** → không có gì được gửi; thử **Cho phép trên site này** (khi có) → lần sau trên site đó chạy không hỏi (nếu chưa đặt Ask);
   - đặt site **Allow** hoặc bật **Auto** (Settings → General) → thao tác ghi tự chạy;
   - thử thanh toán/cấp quyền/prompt dialog: không có thẻ Approve, MCP nhận `USER_STEP`.
6. Gọi `notifications/cancelled` khi thẻ đang chờ: thẻ biến mất, badge giảm, không có gì được gửi.
7. Mở một MCP client thứ hai với cùng cấu hình: bridge thứ hai không bind được cổng, thoát với lỗi rõ và client thứ hai không có phiên; client đầu không bị ảnh hưởng.
8. Đóng MCP client (bridge thoát): extension về **đang chờ bridge**, tab được nhả, badge/thẻ bị gỡ.
9. Bật lại, chia sẻ tab, rồi trong `chrome://extensions` tắt/bật tiện ích (hoặc để Chrome tạm dừng service worker): extension kết nối lại trong ≤ 60 s, phiên mới được tạo, tab đã chia sẻ được khôi phục, `ref` cũ bị từ chối có kiểu (`REF_UNKNOWN`...).
10. Trong Settings → MCP bấm **tạo token mới**: kết nối cũ đóng, cấu hình copy ra có token mới; client phải cập nhật cấu hình mới kết nối lại.
11. Tắt MCP: kết nối đóng, tab được nhả, danh sách tab chia sẻ trống, badge tắt.

## 4. Kỳ vọng phi chức năng

- Không có quyền Chrome mới/cảnh báo cài đặt mới.
- Token không xuất hiện trong URL, log, audit hay response của tool; nội dung trang vẫn nằm trong ranh giới dữ liệu không tin cậy và bí mật vẫn được che.
- Agent, hội thoại chat và test panel hoạt động như trước; chính sách `sensitive` của test panel không đổi.
- `pnpm autorun` (kiểm tra trình duyệt) vẫn chạy tay, không nằm trong CI theo quy ước repo.
