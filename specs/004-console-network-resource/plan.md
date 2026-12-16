# Implementation Plan: Đọc console, network và resource của trang

**Feature**: `specs/004-console-network-resource/spec.md` · **Branch**: `004-console-network-resource`
**Ngày**: 2026-12-16 · **Constitution**: `.specify/memory/constitution.md` (chưa điền) → ràng buộc thực tế là `AGENTS.md`.

## 1. Bối cảnh và phạm vi

Lớp điều khiển trình duyệt hiện chỉ quan sát DOM/AX qua probe. Spec 004 thêm ba tool **chỉ-đọc** để agent tự chẩn đoán: `console` (log/exception), `network` (request + response body), `resource` (resource tree + nội dung). Đây là spec nền của chuỗi 004–009; không đổi bất biến nào của lớp.

## 2. Quyết định thiết kế (đã chốt)

1. **Ba tool, dạng action cho `network`/`resource`**: `console` (lọc theo level/since/limit), `network` (`view: list|body`), `resource` (`action: tree|content`).
2. **Nguồn dữ liệu là CDP, không phải probe**: thu qua `Log.enable`, `Runtime.enable`, `Network.enable` và các sự kiện `Log.entryAdded`, `Runtime.consoleAPICalled`, `Runtime.exceptionThrown`, `Network.requestWillBeSent/responseReceived/loadingFinished/loadingFailed`.
3. **Bộ đệm hữu hạn theo tab**, giữ trong `TabState`, làm mới khi attach, dọn khi gỡ debugger/tab đóng/worker khởi động lại.
4. **Không dọn bộ đệm khi điều hướng** (khác FR-010 ban đầu): nếu dọn, trường hợp form POST điều hướng sẽ mất chính request cần đọc. Bộ đệm vẫn "vứt đi" vì có hạn mức và bị dọn khi detach; mỗi mục mang URL của tài liệu đã phát sinh nó. Spec FR-010/Edge case được cập nhật theo.
5. **URL hiển thị dùng `requestUrl` sẵn có** (origin + path, bỏ query/fragment/userinfo) — cùng quy tắc evidence, tránh rò secret qua query.
6. **Header nhạy cảm bị che** (`authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `x-auth-token`, `x-csrf-token`, `x-xsrf-token`, `api-key`, `apikey`). Header xuất hiện ở view `body` (chi tiết một request), không ở danh sách.
7. **Body chỉ đọc khi là text**; body base64 (nhị phân) và body đã bị dọn → lỗi có kiểu `CAPTURE_FAILED` kèm lý do (degrade loudly).
8. **Mọi văn bản trang nằm trong ranh giới page-content**; `maskSecrets` của phiên vẫn áp thêm như mọi kết quả khác.
9. **Không thêm quyền Chrome**: dùng `chrome.debugger` sẵn có → 0 cảnh báo cài đặt mới.

## 3. Kiến trúc

- `src/browser-control/protocol/` — schema (`ConsoleArgsSchema`, `NetworkArgsSchema`, `ResourceArgsSchema`), kiểu kết quả (`ConsoleData`, `NetworkData`, `NetworkBodyData`, `ResourceTreeData`, `ResourceContentData`, `ResourceEntryData`), ba mục `TOOL_SPECS` (capability `core`, `readOnly: true`).
- `src/browser-control/core/perception/diagnostics.ts` — `Diagnostics` (bộ đệm console/network có hạn mức) + hàm thuần biến đổi payload CDP (`consoleText`, `levelFromConsoleType`, `levelFromLog`, `redactHeaders`) + hằng hạn mức.
- `src/browser-control/core/tools/diagnostics.ts` — handler `readConsole`, `network`, `resource`.
- `src/browser-control/core/tools/index.ts` — đăng ký ba handler.
- `src/browser-control/core/controller.ts` — `TabState.diagnostics`; đăng ký sự kiện + enable trong `attach`; dọn trong `onDetach`; thêm `ToolOutcome.sourceSite` để `#render` lấy đúng site cho ranh giới.
- `src/browser-control/core/text.ts` — chuyển `requestUrl` về đây (dùng chung), `evidence.ts` import lại; giữ re-export để test cũ không đổi.
- `src/agent/tools.ts` — thêm `console`, `network`, `resource` vào `GROUPS` = `reading` (để được cấp cho agent; `kindOf` tự phân loại `read`).

## 4. Hạn mức mặc định

- Console: tối đa 500 mục; mỗi mục ≤ 2.000 ký tự; trả mặc định 50 mục mới nhất, tối đa 200.
- Network: tối đa 500 request/phiên; danh sách mặc định 50, tối đa 200.
- Body: tối đa 20.000 ký tự.
- Resource tree: tối đa 200 tài nguyên; content tối đa 20.000 ký tự.

## 5. Kiểm thử

- **Unit (payload CDP ghi lại)**: `core/__tests__/diagnostics.test.ts` — biến đổi payload, ánh xạ level, che header, hạn mức/cắt, lọc.
- **Controller (attachment giả phát sự kiện)**: `core/__tests__/diagnostics-call.test.ts` — `session.call('console'|'network'|'resource')` với sự kiện giả, kiểm tra ranh giới, che secret, URL bỏ query, body/resource đọc được.
- **Trình duyệt**: fixture `fixtures/pages/diagnostics.html` + `diagnostics-script.js` + `diagnostics-data.json`, và check `src/background/checks/diagnostics.ts` (`pnpm autorun diagnostics`).
- `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.

## 6. Rủi ro và cách xử lý

- **Sự kiện subframe/OOPIF**: chỉ enable miền trên session gốc; sự kiện từ session khung con (do Puppeteer tự bật) vẫn tới qua `cdp.on` không giới hạn session. Nếu thiếu, ghi nhận là giới hạn, không im lặng.
- **`Runtime.enable`/`Network.enable` trùng với Puppeteer**: gửi best-effort, bỏ qua lỗi.
- **Bộ nhớ worker**: bộ đệm hữu hạn, không lưu body (đọc khi được hỏi).
- **Rò secret**: URL bỏ query; header nhạy cảm che; `maskSecrets` áp thêm; body là text và có thể chứa secret của trang (không nhận biết được) → ghi rõ trong docs/PRIVACY.

## 7. Tài liệu phải cập nhật

`docs/browser-control/overview.md` (quan sát thêm console/network/tài nguyên), `PRIVACY.md` (nội dung console/network đã che secret có thể tới model), `AGENTS.md` (mô tả lớp + Structure), `specs/004-.../spec.md` (FR-010, hạn mức).
