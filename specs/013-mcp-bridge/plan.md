# Implementation Plan: Cầu nối MCP cho lớp điều khiển trình duyệt

**Feature**: `specs/013-mcp-bridge/spec.md` · **Branch**: `013-mcp-bridge` · **Ngày**: 2026-12-18
**Phụ thuộc**: nền tảng đã có của repo — `src/browser-control/protocol/{catalogue,schemas,results}.ts`, `src/browser-control/core/controller.ts`, `src/extension/{layer,permissions,prompt-broker,border,run-manager,panel-port}.ts`, `src/store/{settings,storage}.ts`, `src/ui/protocol.ts`, `src/side-panel/**`, `src/options/**`, `specs/004`, `specs/007`, `specs/008`.

## Summary

Thêm cầu nối MCP đầu tiên của Nexora, chỉ mở **lớp điều khiển trình duyệt** cho ứng dụng ngoài. Kiến trúc đã chốt: MCP client spawn tiến trình Node `nexora-mcp` (stdio MCP, đóng gói npm, chạy bằng `npx`); bridge mở WebSocket chỉ trên `127.0.0.1`; extension (service worker) chủ động kết nối ra khi MCP được bật trong Settings. Giao thức MCP hỗ trợ bản hiện hành **`2026-07-28`** (stateless, `server/discover`, `_meta` từng request, `resultType`, `ttlMs`/`cacheScope`) và tương thích ngược client handshake `2025-11-25`/`2025-06-18` (`initialize`, `ping`). Một kết nối MCP tại một thời điểm; xác thực bằng Origin `chrome-extension://<id>` + token trong message đầu; phiên layer riêng với capability `selector, vision, eval, files` (upload chỉ bytes), `handover: true`, không `human`; tab do người dùng chia sẻ hoặc do MCP tự mở; thao tác ghi theo Ask/Auto + quy tắc site, thẻ duyệt trong side panel kèm badge; hủy lời gọi, chỉ báo viền sáng hiện có, khôi phục tab sau khi service worker restart; cấu hình trong Settings → MCP.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (extension, `src/**`); Node.js 24 LTS + ESM JavaScript (`.mjs`) cho tiến trình bridge (`mcp-bridge/`), không cần bước build hay cấu hình mới. pnpm 10.34.7, WXT 0.21.4, Vitest 5.0.5, zod 4.6.7.

**Primary Dependencies**: chỉ thêm `ws` (WebSocket server cho bridge) vào `devDependencies` của root `package.json` cho dev/test; gói npm của bridge (manifest do maintainer thêm) khai báo `ws` là dependency runtime. **Không** thêm `@modelcontextprotocol/sdk`; phần JSON-RPC stdio và giao thức MCP tự viết trong repo theo đặc tả MCP `2026-07-28` + tương thích ngược `2025-11-25`/`2025-06-18`. Phía extension dùng `WebSocket` có sẵn của trình duyệt.

**Storage**: `chrome.storage.local` khóa `nexora.mcp` cho cấu hình MCP (`enabled`, `port`, `token`); `chrome.storage.session` khóa `nexora.mcp.runtime` cho trạng thái kết nối, danh sách tab đã chia sẻ (id + tiêu đề + url để hiển thị) — bị xóa khi trình duyệt đóng/tải lại tiện ích. Quyền/site rule vẫn ở `nexora.siteRules`; cài đặt chung vẫn ở `nexora.settings`.

**Testing**: Vitest cho `src/mcp/` (giao thức MCP, ánh xạ tool/kết quả), `src/extension/mcp/` (state machine, prompt host, tab, border, prompt route) và kiểm thử tích hợp Node với bridge thật (spawn `mcp-bridge/index.mjs`, MCP client giả lập qua stdio, extension giả lập qua WebSocket). Kiểm tra trình duyệt chạy tay bằng `pnpm autorun mcp-bridge` (transport MCP giả lập, tab thật). Quickstart có ca kiểm tra tay với MCP client thật.

**Target Platform**: Chrome/Edge MV3 extension (service worker) + Node 24 bridge trên cùng máy người dùng.

**Project Type**: single extension package + thư mục bridge độc lập (mã nguồn/test trong repo; manifest npm là bước maintainer).

**Performance Goals**: độ trễ thêm của bridge trên máy cục bộ (p95) < 50 ms so với gọi lớp trực tiếp; kết nối lại sau khi service worker khởi động lại trong ≤ 60 s; nhả tab khi ngắt/tắt trong ≤ 5 s.

**Constraints**: không thêm quyền Chrome/cảnh báo cài đặt; không đổi bất biến lớp; `src/browser-control/**` không import ra ngoài; code ngoài lớp chỉ import lớp qua `src/browser-control/index.ts`; `src/side-panel`/`src/options` không import `agent`/`extension`/`background`; `src/agent` không chạm `chrome`; không sửa tệp bị `file-guard` chặn trong PR (`AGENTS.md`, `entrypoints/`, manifest/quyền, `*.config.*`, `vitest.config.mts`, `mcp-bridge/package.json`, `pnpm-workspace.yaml`, `fixtures/` gốc).

**Scale/Scope**: một người dùng, một kết nối MCP tại một thời điểm, một phiên layer, ~20 tool của catalogue hiện có; không đa client, không đa trình duyệt.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` vẫn là mẫu chưa điền như các spec 008–012 đã ghi nhận; không có nguyên tắc đã ratified. Ràng buộc thực tế là `AGENTS.md`. Kiểm tra:

- **Lớp tất định, không model**: MCP chỉ là một client khác của lớp; không đưa model/prompt vào `src/browser-control/**`. **Đạt.**
- **Không remote CDP, `chrome.debugger` là cách duy nhất**: bridge chỉ chuyển tiếp JSON-RPC tới extension; không dùng CDP ngoài tiện ích. **Đạt.**
- **Phần tử không qua Puppeteer; refs fail closed; retries trước dispatch; không thay thế ngầm; ba kết quả tách biệt; quan sát chỉ đọc; giới hạn mọi thứ; state disposable; hành động có hậu quả cần người**: MCP gọi đúng `Session.call` và giữ nguyên pipeline; hủy dùng `AbortSignal`; phiên mới sau SW restart, ref cũ bị từ chối; thẻ duyệt và `USER_STEP` giữ nguyên. **Đạt.**
- **Quyền của người dùng**: phiên MCP dùng `Permissions.decide` + `defaultMode` + site rule; không có lời gọi MCP đổi policy/capability; không có `devtools`; không `ask_user`. **Đạt.**
- **Nội dung trang là dữ liệu**: mọi kết quả vẫn đi qua `Result.text` đã bọc untrusted boundary + che bí mật; bridge không diễn giải nội dung trang. **Đạt.**
- **Một agent, không MCP trước đây**: feature này **mở đúng một cửa ngoài** mà `AGENTS.md` dự liệu ("qua một cầu nối MCP trong tương lai"); `AGENTS.md` là tệp maintainer-only nên không sửa trong PR — ghi issue/ghi chú cho maintainer; tài liệu trong `docs/` cập nhật. **Đạt, có ghi chú maintainer.**
- **Quy tắc import**: code MCP nằm ngoài `src/browser-control/`, chỉ import lớp qua `@src/browser-control`; `src/side-panel`/`src/options` chỉ nói chuyện qua protocol/`chrome.storage`; không thêm quyền Chrome. **Đạt.**

Không có vi phạm cần Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/013-mcp-bridge/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── mcp-wire.md
│   └── mcp-tools.md
├── checklists/
│   ├── requirements.md
│   └── mcp-readiness.md
├── status.json
└── tasks.md
```

### Source Code (repository root)

```text
mcp-bridge/
└── index.mjs                    # Bridge Node: stdio MCP ↔ WebSocket 127.0.0.1 (dùng ws); manifest/workspace do maintainer thêm

src/
├── mcp/                         # Thuần (không chrome.*), dùng lớp qua @src/browser-control
│   ├── protocol.ts              # JSON-RPC/MCP: kiểu, thương lượng phiên bản, lỗi chuẩn
│   ├── wire.ts                  # Envelope WebSocket: auth/rpc/ping/pong, giới hạn kích thước
│   ├── tools.ts                 # listTools → MCP tool; tools/call ↔ Session.call; ánh xạ Result/image
│   ├── server.ts                # McpServer: vòng đời MCP, in-flight calls, hủy, một yêu cầu một id
│   └── __tests__/               # protocol.test.ts, tools.test.ts, server.test.ts, bridge.test.ts (tích hợp bridge thật)
├── extension/
│   ├── mcp/
│   │   ├── service.ts           # McpService: kết nối WS, auth, reconnect, alarm, phiên layer, tab, trạng thái
│   │   ├── prompts.ts           # McpPromptHost: thẻ duyệt MCP + badge + rút thẻ
│   │   ├── call.ts              # Gọi tool qua Session.call + viền sáng (acting/flash/around), không con trỏ
│   │   └── tabs.ts              # Chia sẻ/bỏ chia sẻ/khôi phục tab, lưu storage.session
│   ├── border.ts                # (sửa) thêm phạm vi MCP vào PageBorder
│   ├── layer.ts                 # (sửa) PromptRoute có session (ownsSession) để định tuyến đúng phiên
│   ├── run-manager.ts           # (sửa) uỷ quyền lệnh panel MCP; giữ connections/emit
│   ├── index.ts                 # (sửa) khởi động McpService, alarm, message từ options, delete-all
│   └── __tests__/               # mcp-service.test.ts, mcp-prompts.test.ts, mcp-tabs.test.ts, border.test.ts, layer-routing.test.ts
├── browser-control/core/
│   ├── ports.ts                 # (sửa) ConfirmRequest/AskRequest thêm sessionId?: string (cổng host, không phải protocol)
│   ├── interaction/gate.ts      # (sửa) điền sessionId khi tạo ConfirmRequest
│   └── tools/ask.ts             # (sửa) điền sessionId khi tạo AskRequest
├── store/mcp.ts                 # (mới) McpSettings, mcpStorage (local), mcpRuntimeStorage (session), token, buildMcpConfig
├── ui/protocol.ts               # (sửa) lệnh/sự kiện MCP cho panel + MCP_REQUEST cho options
├── ui/locales/{en,zh_CN,zh_TW,vi}.json   # (sửa) chuỗi MCP ở bốn catalogue
├── side-panel/
│   ├── App.tsx                  # (sửa) nút chia sẻ tab + thẻ duyệt MCP + trạng thái
│   ├── state.ts                 # (sửa) reducer cho trạng thái MCP từ snapshot/event
│   ├── McpCards.tsx             # (mới) thẻ duyệt MCP (dùng lại kiểu thẻ hiện có)
│   └── McpTabToggle.tsx         # (mới) chia sẻ/bỏ chia sẻ tab hiện tại
├── options/
│   ├── App.tsx                  # (sửa) thêm mục MCP vào SECTIONS
│   └── McpSection.tsx           # (mới) bật/tắt, cổng, token, Copy cấu hình, trạng thái, tab chia sẻ
└── background/checks/
    ├── index.ts                 # (sửa) import check mới
    └── mcp-bridge.ts            # (mới) check autorun: McpServer + transport giả lập trên tab thật

docs/features/mcp-bridge.md      # (mới) tài liệu tính năng
docs/README.md, docs/browser-control/overview.md, docs/out-of-scope.md, PRIVACY.md   # (sửa)
package.json (chỉ devDependencies: ws), pnpm-lock.yaml                              # (sửa)
```

**Structure Decision**: Mã thuần giao thức MCP ở `src/mcp/` (test bằng Vitest, không cần Chrome); wiring trong service worker ở `src/extension/mcp/`; bridge Node ở `mcp-bridge/` (thư mục riêng theo quyết định FR-043). `src/side-panel`/`src/options` vẫn chỉ giao tiếp qua `src/ui/protocol.ts` hoặc `chrome.storage`; `src/options` đọc cấu hình/trạng thái MCP trực tiếp từ storage (như mọi section settings khác) và gửi lệnh bỏ chia sẻ tab qua `MCP_REQUEST` (`chrome.runtime.onMessage` có kiểm `sender.id`).

## 1. Quyết định đã chốt (chi tiết thực thi)

### A. Giao thức giữa extension và bridge

1. **Envelope WebSocket** (`contracts/mcp-wire.md`): JSON text; `{ v: 1, kind: 'auth', token, extensionId }` là message **đầu tiên** extension gửi sau khi mở socket; bridge trả `{ v: 1, kind: 'auth_ok' }` hoặc `{ v: 1, kind: 'auth_error', error }` rồi đóng. Sau đó hai bên gửi `{ v: 1, kind: 'rpc', message: <JSON-RPC> }`, `{ v: 1, kind: 'ping' }`, `{ v: 1, kind: 'pong' }`. Token **không** nằm trên URL.
2. **Xác thực bridge**: đọc `NEXORA_MCP_PORT` (mặc định `17897`), `NEXORA_MCP_TOKEN`, `NEXORA_EXTENSION_ID` từ env (không nhận token qua argv để tránh lộ trong process list). Kiểm tra `Origin` của WebSocket là `chrome-extension://$NEXORA_EXTENSION_ID`; so token bằng SHA-256 + `timingSafeEqual`. Sai Origin → từ chối HTTP 403/đóng; sai token → `auth_error` + đóng; quá 5 s chưa auth → đóng; mọi message trước auth bị bỏ.
3. **Bridge** (`mcp-bridge/index.mjs`): ESM Node 24, import `ws`; đọc stdin theo dòng NDJSON, ghi stdout chỉ message MCP hợp lệ (log ra stderr, không bao giờ in token). Bridge **chỉ chuyển tiếp**: chuyển request/notification từ MCP client thành `rpc` tới extension và trả response về stdout; trả lời `ping` của MCP client **legacy** tại bridge (`{ result: {} }`) để handshake sống kể cả khi extension tạm mất (`2026-07-28` bỏ `ping`). Khi chưa có extension kết nối, request được giữ tối đa `CONNECT_WAIT_MS = 5000` ms (chỉ để client khởi động kịp), hết hạn trả JSON-RPC error `-32001` "Nexora extension is not connected..."; **không** xếp hàng lâu hơn, không tự thử lại lời gọi. Một kết nối extension tại một thời điểm: kết nối mới chỉ được nhận sau khi kết nối cũ đã đóng/hết ping timeout; nếu kết nối cũ còn sống thì từ chối kết nối mới. Giới hạn mỗi frame WS/MCP `MAX_MESSAGE_BYTES = 16 MiB`; vượt → lỗi, không crash. Đóng stdin (EOF) → đóng WS và thoát; WS đóng → giữ phiên stdio (client còn mở) và chờ extension kết nối lại.
4. **Kết nối phía extension** (`src/extension/mcp/service.ts`): khi `enabled`, bảo đảm token (`ensureMcpToken()` nếu rỗng), mở `WebSocket("ws://127.0.0.1:<port>")`; gửi auth với `chrome.runtime.id` + token; chờ `auth_ok` ≤ 5 s; gửi `ping` mỗi 20 s (giữ service worker sống — Chrome 116+ tính hoạt động WebSocket là hoạt động của worker); coi kết nối chết nếu 60 s không có message/pong; đóng socket khi `enabled` tắt, đổi cổng/token, hoặc SW dừng. Kết nối lại với backoff 1, 2, 4, 8, 16, 30 s và một alarm `mcp-reconnect` (`periodInMinutes: 0.5`) tạo khi bật, xóa khi tắt; alarm đánh thức worker sau khi bị Chrome tắt và kết nối lại nếu đang tắt kết nối. Chỉ thử kết nối khi `enabled` và token không rỗng. Mỗi lần đóng socket cũ dùng số thế hệ (generation) để bỏ qua callback muộn.
5. **Bên nhận yêu cầu MCP** (`src/mcp/server.ts`): JSON-RPC 2.0; hỗ trợ **`2026-07-28`** (stateless) và tương thích ngược **`2025-11-25`**, **`2025-06-18`**.
   - `2026-07-28`: không có `initialize`/phiên giao thức; mỗi request mang `_meta` `io.modelcontextprotocol/protocolVersion` (phải là `2026-07-28` hoặc bản hỗ trợ), `clientCapabilities`, `clientInfo`; phải hỗ trợ `server/discover` trả `{ resultType: "complete", supportedVersions: ["2026-07-28","2025-11-25","2025-06-18"], capabilities: { tools: { listChanged: false } }, _meta: { "io.modelcontextprotocol/serverInfo": { name: "nexora", version: <manifest> } }, ttlMs, cacheScope }`; `tools/list` trả `{ resultType: "complete", tools, ttlMs, cacheScope }` (thứ tự tất định theo catalogue); `tools/call` trả `{ resultType: "complete", content, structuredContent?, isError }`; `notifications/cancelled` vẫn hỗ trợ; không có `ping` (nếu client gửi → `-32601`). `ttlMs: 0`, `cacheScope: "private"` (danh sách tool cố định theo phiên nhưng không cache qua ngữ cảnh khác). Phiên bản không hỗ trợ → JSON-RPC error `-32022` kèm `data.supportedVersions`.
   - Legacy `2025-11-25`/`2025-06-18`: `initialize` (thương lượng bản hỗ trợ, trả đúng bản client xin nếu hỗ trợ, ngược lại trả `2025-11-25`), `notifications/initialized`, `ping`, `tools/list`, `tools/call`, `notifications/cancelled`; client legacy gọi `tools/list`/`tools/call` trước `initialize` → JSON-RPC error `-32010`; kết quả legacy không cần `resultType`/`ttlMs`/`cacheScope` (có thể bỏ hoặc giữ tương thích).
   - Chung: `capabilities: { tools: { listChanged: false } }`; request không hỗ trợ → `-32601`; params sai cấu trúc → `-32602`; tool không có trong `tools/list` → `-32602`; `tools/call` với tham số tool sai → kết quả tool `isError: true` (theo MCP, không phải lỗi JSON-RPC); `notifications/cancelled` tìm `requestId` đang chạy, abort `AbortController`, thu hồi thẻ/không gửi input nếu chưa gửi, không gửi response cho request đã hủy. Mọi request `tools/call` chạy độc lập; lớp tự khóa theo tab.
6. **Ánh xạ kết quả** (`src/mcp/tools.ts`, `contracts/mcp-tools.md`): `tools/list` lấy `session.listTools()` (đã lọc capability + `available`, giữ thứ tự tất định của catalogue), mỗi tool `{ name, description, inputSchema: argsJsonSchema(spec), annotations: isReadOnly static true ? { readOnlyHint: true } : undefined }`. `tools/call` gọi `session.call(name, args, { signal })`. Mọi `Result`: `resultType: "complete"` (2026-07-28), `content: [{ type: "text", text: result.text }]`, `structuredContent: result.data` (khi có; bất kỳ giá trị JSON nào), `isError: !result.ok`. `screenshot` thành công: thêm `{ type: "image", data: base64, mimeType: "image/png" }` vào content; `structuredContent` bỏ trường `base64` (giữ metadata); text không lặp base64. Tool không có trong `tools/list` → JSON-RPC `-32602`; `ok: false` của lớp cho tool hợp lệ (kể cả `INVALID_ARGUMENT`/`CAPABILITY_DISABLED`/`NEEDS_USER`/`USER_STEP`/`CANCELLED`) → kết quả tool `isError: true`; lỗi cú pháp JSON/JSON-RPC → lỗi giao thức.

### B. Phiên layer, tab, quyền và thẻ duyệt

7. **Cấu hình phiên MCP** (`src/extension/mcp/service.ts`): `controller.createSession({ capabilities: ['selector','vision','eval','files'], uploadSources: ['attachments'], handover: true, confirmTimeoutMs: Infinity, askTimeoutMs: 300_000, boundary: { labels: AGENT_LABELS }, decideWrite: q => permissions.decide(currentDefaultMode, q), urlPolicy: { allow: [], deny: [], blocked: permissions.blockedSites() }, reveal: async () => false, onTabJoined: (tabId, how) => ... })`. `currentDefaultMode` đọc `settingsStorage` mỗi lần `decideWrite` được hỏi (thay đổi ở Settings → General có hiệu lực ngay). `permissions.onBlockedChange` cập nhật `session.setUrlPolicy` như RunManager làm với phiên agent. `reveal: false`: MCP không tự kéo tab lên trước/đổi cửa sổ; người dùng thấy viền sáng khi nhìn tab. `onTabJoined` thêm tab do MCP mở/thừa hưởng (`opened`, `page-opened`) vào danh sách tab chia sẻ + viền sáng; `how === 'shared'` do chính service chủ động gọi nên bỏ qua để tránh trùng.
8. **Vòng đời phiên**: sau `auth_ok` tạo phiên layer MỚI cho kết nối bridge (giao thức `2026-07-28` không có phiên giao thức; phiên layer gắn với kết nối stdio/WS), khôi phục tab từ `chrome.storage.session`, đăng ký prompt route MCP, cập nhật trạng thái `connected`; không phụ thuộc `initialize` (legacy `initialize` chỉ là handshake của client cũ, không tạo phiên layer lần nữa). Khi WS đóng/lỗi/tắt MCP/đổi token/đổi cổng: hủy mọi lời gọi đang chạy (`AbortController`), rút mọi thẻ MCP, `controller.closeSession(session)`, bỏ viền sáng MCP, xóa prompt route, cập nhật trạng thái (`waiting` hoặc `off`/`error`). `closeSession` nhả tab và gỡ debugger nếu không phiên nào khác giữ. Khi SW khởi động lại: trạng thái trong RAM mất; khôi phục cấu hình từ `nexora.mcp`, alarm/khởi động lại service nếu `enabled`; tab đã chia sẻ còn trong `chrome.storage.session` được chia sẻ lại vào phiên MỚI sau khi `chrome.tabs.get` xác nhận tab còn mở, URL http(s), không bị chặn; tab không còn thì gỡ khỏi danh sách; ref/ảnh/thẻ cũ không khôi phục. `chrome.tabs.onRemoved` gỡ tab khỏi danh sách và viền sáng.
9. **Chia sẻ tab** (`src/extension/mcp/tabs.ts`): lệnh panel `mcp-share-tab` (tab hiện tại của panel) bật/tắt chia sẻ; bỏ chia sẻ cũng từ Settings (`MCP_REQUEST` op `unshare-tab`). Chia sẻ chỉ khi MCP đang bật; kiểm tra URL http(s) (không chia sẻ `chrome://`, tiện ích, ...), kiểm tra site bị chặn qua `session.share`/`checkTabSite`; nếu chưa có phiên (đang chờ bridge) vẫn ghi id để áp dụng khi phiên tạo; ghi `mcpRuntimeStorage.sharedTabs`; gọi `session.share(tabId, { activate: false })` nếu có phiên; cập nhật `border.mcpTabsChanged`. Bỏ chia sẻ: `session.unshareTab(tabId)` nếu phiên có tab, gỡ khỏi storage, cập nhật viền. Tắt MCP xóa danh sách tab đã chia sẻ và nhả tất cả.
10. **Định tuyến prompt theo phiên** (FR-028..FR-031): thêm `sessionId?: string` vào `ConfirmRequest` và `AskRequest` (`src/browser-control/core/ports.ts`) — cổng host, không phải protocol; `gate.ts`/`ask.ts` điền `ctx.session.id`. `PromptRoute` trong `src/extension/layer.ts` thêm `ownsSession?(sessionId: string): boolean`; `pick(tabId, sessionId)` chọn route có `ownsSession(sessionId) === true` trước, rồi mới tới route theo tab. `McpService` đăng ký route `ownsSession: id => id === currentSession?.id`, `prompt: mcpPromptHost.userPrompt()`. Nhờ vậy một tab vừa thuộc hội thoại agent vừa được chia sẻ cho MCP vẫn đưa thẻ về đúng chủ thể; khóa tab của lớp tự xếp hàng các lời gọi.
11. **Thẻ duyệt MCP** (`src/extension/mcp/prompts.ts`): `McpPromptHost` giữ map thẻ đang mở; `confirm(request, signal)` tạo `McpPrompt` (id, tabId, category, action, target, site, frameHost?, destinationHost?, intent?, reason?, canRemember, script?, openedAt), phát `mcp_prompt_open` tới mọi panel connection và cập nhật badge (`chrome.action.setBadgeText` = số thẻ, màu accent; xóa khi 0 hoặc khi tắt MCP/phiên đóng); chờ `answer` hoặc `signal` abort (logout: phát `mcp_prompt_closed`, xóa badge, trả `decline`). `answer(promptId, answer)` như `PromptBroker`: `approve-remember` + `canRemember` + `site` gọi `permissions.allow(site)`; trả boolean. Không có timeout tự động (`confirmTimeoutMs: Infinity`). `ask` từ phiên MCP không dùng (không có `human`) nhưng route trả `{ outcome: 'cancel' }`. `withdrawAll()` khi phiên đóng. Thẻ hiện trong side panel ở khu vực riêng (`McpCards`), kể cả khi không có hội thoại; panel mở lúc nào nhận snapshot `mcp` rồi.
12. **Viền sáng** (`src/extension/border.ts`): thêm phạm vi MCP — `#mcpTabs = new Set<number>()`, `#mcpRunning = false`; `mcpConnected(tabs)`, `mcpTabsChanged(added, removed)`, `mcpDisconnected()`; `#wanted(tabId)` trả true khi `#acting === tabId` và `enabled()` và (hội thoại đang chạy giữ tab **hoặc** `#mcpRunning` và `#mcpTabs` có tab). `McpService` bật/tắt `mcpRunning` theo kết nối; `src/extension/mcp/call.ts` bắt chước hành vi viền của `layerPort` nhưng **bỏ hoàn toàn con trỏ**: với `read`/`snapshot`/`find` gọi `border.flash(tabId, 'scan')`; với `screenshot` dùng `cleanScreenshotArgs` của lớp và `border.around(tabId, run)` rồi `flash(tabId, 'screenshot')` khi thành công; với `scroll`/`navigate` gọi `border.flash(tabId)` sau khi chạy; với tool khác gọi `border.acting(tabId)` trước khi chạy; không gọi `border.cursor`, không `beforePress`/`beforeFill`/`tabsCue`. `border.start()` vẫn tắt mọi viền cũ khi worker khởi động; `mcpDisconnected()` tắt viền các tab MCP.
13. **UI/panel protocol**: `src/ui/protocol.ts` thêm lệnh `mcp-share-tab`, `mcp-unshare-tab`, `mcp-answer`; thêm kiểu `McpPrompt`, `McpPanelState` (`enabled`, `status`, `error?`, `sharedTabs`, `prompts`) và event `mcp` (snapshot trạng thái), `mcp_prompt_open`, `mcp_prompt_closed`; `snapshot` có thêm trường `mcp` để panel mở sau nhận ngay. `RunManager.handle` chuyển các lệnh `mcp-*` cho `McpService`; `McpService` phát event tới mọi `runManager.connections`. `McpPanel` nhận trạng thái MCP qua reducer; `McpTabToggle` gửi `mcp-share-tab`/`mcp-unshare-tab` với tab hiện tại; `McpCards` hiển thị thẻ duyệt theo kiểu thẻ hiện có, gửi `mcp-answer`. Options `McpSection` dùng `mcpStorage` + `mcpRuntimeStorage` (liveUpdate), nút Copy cấu hình, nút tạo token mới (`regenerateMcpToken()`), nút bỏ chia sẻ (`MCP_REQUEST`). `DataSection`/delete-all xóa thêm `nexora.mcp` và `nexora.mcp.runtime`.
14. **Settings MCP** (`src/store/mcp.ts`): `McpSettings { enabled: boolean; port: number; token: string }`, mặc định `{ enabled: false, port: 17897, token: '' }`; `mergeMcpSettings` chấp nhận boolean, port nguyên 1..65535 (sai → 17897), token chuỗi (sai → ''). `newMcpToken()` = 32 byte ngẫu nhiên `crypto.getRandomValues` mã base64url; `ensureMcpToken()` tạo nếu rỗng; `regenerateMcpToken()` ghi token mới. `mcpRuntimeStorage` (area session): `{ status: 'off'|'waiting'|'connected'|'error', error?: string, sharedTabs: Array<{ tabId: number; title: string; url: string }> }`. `buildMcpConfig({ port, token, extensionId })` trả đoạn JSON `{ mcpServers: { nexora: { command: 'npx', args: ['-y', 'nexora-mcp'], env: { NEXORA_MCP_PORT, NEXORA_MCP_TOKEN, NEXORA_EXTENSION_ID } } } }` (hàm thuần, test được). Copy dùng `navigator.clipboard.writeText` (có fallback/hiện xác nhận đã sao chép).
15. **Tài liệu và ràng buộc repo**: `docs/features/mcp-bridge.md` mới; cập nhật `docs/README.md` mục lục; `docs/browser-control/overview.md` (bỏ câu "chưa có cầu nối MCP", nói rõ chỉ mở lớp qua bridge localhost); `docs/out-of-scope.md` bỏ mục MCP; `PRIVACY.md` thêm đoạn dữ liệu chỉ đi qua bridge localhost, token lưu cục bộ, không gửi ra ngoài; không sửa `AGENTS.md` trong PR — ghi chú/issue cho maintainer về câu "chưa có MCP" và mục cấu trúc. Root `package.json` chỉ thêm `ws` vào `devDependencies`; `pnpm-lock.yaml` cập nhật; `src/options/licences.ts` giữ nguyên (không thêm runtime dependency vào extension). Manifest/quyền không đổi (`src/ui/manifest-permissions.ts` giữ nguyên); kiểm tra `pnpm autorun permission-warnings`.

## 2. Thay đổi theo tệp

- **Mới**: `mcp-bridge/index.mjs`; `src/mcp/{protocol,wire,tools,server}.ts`; `src/extension/mcp/{service,prompts,call,tabs}.ts`; `src/store/mcp.ts`; `src/side-panel/{McpCards,McpTabToggle}.tsx`; `src/options/McpSection.tsx`; `src/background/checks/mcp-bridge.ts`; `docs/features/mcp-bridge.md`; test dưới `src/mcp/__tests__/`, `src/extension/__tests__/`.
- **Sửa**: `src/browser-control/core/ports.ts` (`sessionId?`), `core/interaction/gate.ts`, `core/tools/ask.ts`; `src/extension/{layer,border,run-manager,index}.ts`; `src/ui/protocol.ts`; `src/side-panel/{App,state}.tsx|ts`; `src/options/App.tsx`; `src/background/checks/index.ts`; `src/ui/locales/{en,zh_CN,zh_TW,vi}.json`; `docs/README.md`, `docs/browser-control/overview.md`, `docs/out-of-scope.md`, `PRIVACY.md`; `package.json` (chỉ `devDependencies`), `pnpm-lock.yaml`.
- **Không sửa**: `src/ui/manifest-permissions.ts`, `entrypoints/**`, `wxt.config.ts`, `vitest.config.mts`, `fixtures/` gốc, `AGENTS.md`, `CLAUDE.md`, `src/options/licences.ts`, `src/browser-control/protocol/**`, `src/browser-control/core` ngoài `ports.ts`/`gate.ts`/`ask.ts` (thay đổi host-port nhỏ, không đổi protocol/bất biến).

## 3. Kiểm thử

**Unit (Vitest, `src/**/__tests__`):**
- `src/mcp/__tests__/protocol.test.ts`: `2026-07-28` stateless (`_meta` protocolVersion, `server/discover`, `resultType`, `ttlMs`/`cacheScope`); legacy `2025-11-25`/`2025-06-18` (`initialize`, `ping`, bản khác → `2025-11-25`); `initialize` bắt buộc ở legacy (`-32010`); phiên bản không hỗ trợ (`-32022` + danh sách); method lạ (`-32601`); JSON/params sai (`-32700`/`-32602`); `notifications/cancelled` bỏ response.
- `src/mcp/__tests__/tools.test.ts`: `tools/list` khớp `session.listTools()` + `argsJsonSchema` + tên y nguyên, thứ tự tất định, `resultType`/`ttlMs`/`cacheScope`; `screenshot` trả image content, không lặp base64 trong structured; `ok:false` → `isError:true`; tool không có trong danh sách → JSON-RPC `-32602`; lỗi layer/capability; hủy → `AbortSignal` và không gửi lại; upload paths bị lớp từ chối.
- `src/mcp/__tests__/server.test.ts`: nhiều lời gọi đồng thời, id khớp, hủy đúng request, đóng socket hủy tất cả, không treo.
- `src/mcp/__tests__/bridge.test.ts` (Node, tích hợp): spawn `node mcp-bridge/index.mjs` với cổng trống; client stdio NDJSON giả lập + extension WebSocket giả lập (global `WebSocket` của Node 24): `server/discover`/`tools/list`/`tools/call` (client `2026-07-28`) và `initialize`/`tools/list`/`tools/call` (client legacy) đi qua; Origin sai/token sai bị từ chối; message đầu không phải auth bị đóng; quá 16 MiB bị từ chối; extension chưa kết nối → `-32001` sau `CONNECT_WAIT_MS`; đóng stdin → bridge thoát; token không xuất hiện trong log.
- `src/extension/__tests__/mcp-service.test.ts`: state machine với port giả (WebSocket giả, storage giả, controller/session giả): bật/tắt, đổi port/token, một kết nối, reconnect/backoff, tạo/đóng phiên, khôi phục tab từ storage.session (chỉ tab còn mở, http(s), không bị chặn), xóa tab khi đóng, hủy lời gọi/ thu hồi thẻ khi ngắt.
- `src/extension/__tests__/mcp-prompts.test.ts`: thẻ duyệt MCP mở/chờ/trả lời; approve/decline/approve-remember → `permissions.allow`; hủy/ngắt/tắt → rút thẻ + badge; badge đếm đúng; không timeout tự động.
- `src/extension/__tests__/layer-routing.test.ts`: `sessionId` trong `ConfirmRequest` chọn đúng route MCP kể cả khi tab cũng thuộc hội thoại; route agent/test panel không đổi khi không có sessionId.
- `src/extension/__tests__/border.test.ts` (bổ sung): phạm vi MCP bật/tắt viền theo `pageBorder`, không con trỏ; `around` ẩn viền khi screenshot; `mcpDisconnected` tắt viền.
- `src/store/__tests__/mcp.test.ts`: merge cấu hình, port hợp lệ/không, token sinh đủ ngẫu nhiên/regenerate đổi, `buildMcpConfig` không chứa bí mật khác.
- `src/ui/__tests__/catalogues.test.ts` tự động bắt buộc khoá tiếng Anh/4 catalogue; thêm `src/options/__tests__/mcp-section.test.tsx` (nếu cần render kiểm tra trạng thái/token che/copy config) và test side-panel cho `McpCards`/`McpTabToggle` theo mẫu `Cards.test.tsx`.

**Kiểm tra trình duyệt (chạy tay, autorun):** `src/background/checks/mcp-bridge.ts` đăng ký `mcp-bridge` — dùng `McpServer`/`tools` thật với session của test extension trên fixture pages hiện có, transport giả lập trong worker; kiểm tra: đọc trang (`snapshot`/`read`), mở tab, chia sẻ/bỏ chia sẻ tab, thẻ duyệt Ask/Auto (dùng `setResponder` của test panel hoặc panel prompts), hủy, lỗi tab ngoài phiên. Chạy `pnpm autorun mcp-bridge` và `pnpm autorun permission-warnings`.

**Cổng chất lượng:** `pnpm prettier --check .`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`; `pnpm install` sau khi thêm `ws` devDependency; `pnpm autorun permission-warnings`.

## 4. Hạn mức chốt (ghi trong contract/data-model)

| Hạng mục | Giá trị |
|---|---|
| Cổng mặc định bridge/extension | `17897` (nguyên 1..65535, đổi được; bridge chỉ bind `127.0.0.1`) |
| Kích thước message tối đa | 16 MiB (WS frame và dòng stdio); vượt → lỗi, không crash |
| Chờ xác thực WS | 5 s; token so SHA-256 + `timingSafeEqual`; Origin phải khớp `chrome-extension://$NEXORA_EXTENSION_ID` |
| Keepalive | ping mỗi 20 s mỗi bên; kết nối chết sau 60 s im lặng |
| Reconnect | backoff 1–30 s; alarm `mcp-reconnect` chu kỳ 0,5 phút khi bật |
| Chờ extension khi MCP client gọi | tối đa 5 s (chỉ khi chưa có extension), hết hạn trả `-32001`; không hàng đợi |
| Kết nối MCP | tối đa 1 extension ↔ 1 bridge; bridge thứ hai cùng cổng không bind được và thoát với lỗi; kết nối extension thứ hai bị từ chối khi kết nối cũ còn sống |
| Thẻ duyệt | không timeout tự động (`confirmTimeoutMs: Infinity`); rút khi hủy/ngắt/tắt |
| Phiên bản MCP | Hiện hành `2026-07-28` (stateless, `server/discover`, `_meta`, `resultType`, `ttlMs`/`cacheScope`); legacy `2025-11-25`, `2025-06-18` (`initialize`, `ping`); phiên bản không hỗ trợ → `-32022` |
| Capability MCP | `selector`, `vision`, `eval`, `files`; `handover: true` (không `devtools`); không `human`; `uploadSources: ['attachments']` |
| Tab chia sẻ | lưu id trong `chrome.storage.session`; khôi phục khi SW restart nếu còn mở/http(s)/không bị chặn; xóa khi đóng trình duyệt/tải lại tiện ích |
| Upload MCP | chỉ `attachments` base64, tối đa 20 tệp theo schema lớp; tổng message ≤ 16 MiB (không có giới hạn base64 riêng trong schema) |
| Token | 32 byte ngẫu nhiên base64url; nằm trong `chrome.storage.local` (`nexora.mcp`); không vào log/URL |
| Tool | đúng tên layer; schema từ `argsJsonSchema`; ~20 tool theo catalogue hiện có |
