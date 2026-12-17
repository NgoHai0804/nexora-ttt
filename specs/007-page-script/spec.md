# Feature Specification: Chạy script trang do agent cấp

**Feature Branch**: `007-page-script`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Yêu cầu người dùng: "Agent có thể viết script và chạy console". Trong phiên làm rõ, người dùng chốt: **chọn được cả hai world (main và isolated), agent tự chọn**; và **luôn xác nhận mọi chế độ** (không nút Approve, kể cả site đặt Allow).

**Phụ thuộc**: nên làm sau `specs/004-console-network-resource`. Độc lập với 005/006.

## Clarifications

### Session 2026-12-16

- Q: Agent được chạy script ở world nào? → A: Cả hai (`isolated` và `main`), agent tự chọn; `isolated` là mặc định an toàn.
- Q: Script có được tự chạy khi site đặt Allow hoặc phiên ở Auto không? → A: Không. Mỗi lần chạy đều xác nhận, ở mọi chế độ; không có nút "luôn cho phép". Agent không tắt được.
- Q: "Chạy console" nghĩa là gì? → A: Chạy JS như trong console (Runtime.evaluate) trên khung đích; không mở DevTools, không cấp CDP tùy ý.

## Bối cảnh

Khung đã lường trước việc này: `SensitiveCategory` đã có `'script'`, `CAPABILITIES` đã có `'eval'`/`'devtools'`, và bất biến #11 đã nói "script trang do agent cấp không chạy cho tới khi người dùng chấp thuận". Hiện phiên agent bị **gỡ** `eval`/`devtools` (`src/browser-control/core/controller.ts:549,709-711`) và **không** có tool nào, nên agent không thể chạy JS. Spec này mở một tool `script` có kiểm soát chặt, để agent xử lý các trường hợp mà click/type/set không đủ (đọc biến JS, gọi API của app, xử lý canvas) — đặc biệt cho các app đặc thù như Google Sheets.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chạy script khi tool có sẵn không đủ (Priority: P1)

Agent gặp một app mà tool DOM không đủ (ví dụ cần đọc một giá trị trong state của app, hoặc điền một ô dữ liệu phức tạp trong app canvas). Agent soạn một đoạn JS ngắn, chọn world, gọi tool; tiện ích **hỏi người dùng xác nhận**; người dùng đồng ý thì script chạy và trả về kết quả JSON; agent dùng kết quả để tiếp tục.

**Why this priority**: Là toàn bộ giá trị của spec; không có nó thì các story khác vô nghĩa.

**Independent Test**: Fixture page có một biến trong JS; cho agent chạy script đọc biến ở isolated world (không thấy) và main world (thấy); xác nhận hành vi đúng và có xác nhận trước khi chạy.

**Acceptance Scenarios**:

1. **Given** agent soạn script, **When** gọi tool, **Then** tiện ích hiện xác nhận (nội dung script, world, tab) trước khi chạy.
2. **Given** người dùng từ chối, **When** xác nhận bị từ chối, **Then** script KHÔNG chạy và agent nhận biết bị từ chối.
3. **Given** người dùng đồng ý, **When** script chạy, **Then** kết quả JSON (trong hạn mức) trả về cho agent, đã che secret, trong ranh giới nội dung.

---

### User Story 2 - Luôn xác nhận, ở mọi chế độ (Priority: P1)

Dù phiên đang ở Ask, Auto, hay site được đặt Allow, mỗi lần chạy script **vẫn** hỏi người dùng, và **không** có nút Approve biến nó thành tự động. Agent không thể tắt điều này (giống pay/grant/secret).

**Why this priority**: Đây là mắt an toàn bắt buộc; nó biến "chạy JS tùy ý" từ rủi ro cao thành chấp nhận được. Ngang P1 với US1.

**Independent Test**: Đặt site ở Allow và phiên ở Auto; cho agent chạy script; xác nhận vẫn có xác nhận và không có tùy chọn "luôn cho phép".

**Acceptance Scenarios**:

1. **Given** phiên ở Auto và site đặt Allow, **When** agent chạy script, **Then** vẫn hỏi người dùng.
2. **Given** hộp xác nhận script, **When** tìm tùy chọn "không hỏi lại", **Then** không có tùy chọn đó.
3. **Given** agent cố chạy script không qua xác nhận (gọi sai cách), **Then** lớp từ chối và trả lỗi có kiểu.

---

### User Story 3 - Chọn world phù hợp (Priority: P1)

Agent chọn `world: isolated` (mặc định an toàn, không đụng JS của trang) khi chỉ cần DOM; chọn `world: main` khi cần biến/hàm của chính trang. Hai lựa chọn được nêu rõ trong xác nhận để người dùng biết mức tác động.

**Why this priority**: Người dùng chốt "cả hai, agent chọn"; world là quyết định ảnh hưởng trực tiếp tới rủi ro nên phải hiện trong xác nhận.

**Independent Test**: Chạy cùng một đoạn script ở hai world trên fixture có biến JS; xác nhận isolated không thấy, main thấy; và hộp xác nhận ghi rõ world.

**Acceptance Scenarios**:

1. **Given** script ở isolated world, **When** chạy, **Then** không truy cập được biến JS của trang nhưng vẫn thao tác DOM.
2. **Given** script ở main world, **When** chạy, **Then** truy cập được biến/hàm của trang.
3. **Given** hộp xác nhận, **When** hiện, **Then** nêu rõ world và tab đích.

---

### User Story 4 - Hạn mức, dừng được, che secret (Priority: P2)

Script bị chặn thời gian; nếu chạy quá lâu thì bị dừng (terminate) và nêu rõ; kết quả bị chặn kích thước; không để promise treo; kết quả được che secret và bọc như nội dung trang.

**Why this priority**: Cần để không phá bất biến #8 (bounded) và tránh treo tab; xếp P2 sau khi luồng chính và an toàn đã có.

**Independent Test**: Cho script chạy vòng lặp vô hạn; xác nhận bị dừng theo hạn mức và nêu rõ; cho script trả về chuỗi khổng lồ; xác nhận bị cắt và nêu rõ.

**Acceptance Scenarios**:

1. **Given** script chạy vô hạn, **When** vượt hạn mức, **Then** bị dừng (terminate) và kết quả nêu rõ lý do.
2. **Given** script trả về giá trị quá lớn, **When** nhận kết quả, **Then** bị cắt theo hạn mức và nêu rõ.
3. **Given** script trả về giá trị chứa secret đã biết, **When** nhận kết quả, **Then** giá trị đó bị che.

---

### Edge Cases

- Script ném lỗi: trả về lỗi có kiểu/ thông điệp, không tính là thất bại của lớp.
- Trả về giá trị không JSON-serializable (hàm, DOM node, vòng lặp): chỉ serialize phần an toàn, nêu rõ phần bỏ.
- Promise không bao giờ resolve: kết thúc theo hạn mức, nêu rõ.
- `main` world gây tác dụng phụ trên trang: được nêu trong xác nhận; kết quả ghi rõ world đã dùng.
- Khung con / cross-origin / shadow root đóng: chạy trên session của khung đích; nêu rõ nếu khung không tới được.
- Trang không điều khiển được / debugger gỡ / điều hướng giữa chừng: lỗi có kiểu; state vứt đi (bất biến #9).
- CSP của trang: script chạy qua CDP `Runtime` nên không phụ thuộc CSP của trang; nêu rõ nếu có giới hạn.
- Người dùng từ chối nhiều lần: không tự thử lại đường vòng.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Lớp MUST có một tool cho agent chạy JS tự cấp trên một tab/khung đích, có tham số chọn `world` (`main` hoặc `isolated`).
- **FR-002**: Việc chạy script MUST luôn được người dùng xác nhận, ở **mọi chế độ** (Ask, Auto, site Allow), và MUST NOT có nút phê duyệt vĩnh viễn; agent MUST NOT tắt được điều này (giống pay/grant/secret).
- **FR-003**: Hộp xác nhận MUST hiển thị nội dung script, world, và tab/khung đích trước khi chạy.
- **FR-004**: Script MUST được chạy qua kênh CDP trên session của khung đích (không qua Puppeteer hay selector).
- **FR-005**: Kết quả script MUST bị chặn thời gian, chặn kích thước, và chỉ trả về dữ liệu JSON-serializable; khi vượt hạn mức hoặc bị cắt, MUST nêu rõ (bất biến #7, #8).
- **FR-006**: Khi script vượt thời gian, hệ thống MUST dừng thực thi (terminate) và nêu rõ.
- **FR-007**: Kết quả script MUST được che secret và MUST được xử lý như nội dung trang (ranh giới page-content, defuse) khi tới model.
- **FR-008**: Tool này MUST được phân loại là **hành động ghi** (không chỉ-đọc, không phải hành động được Auto chạy không hỏi), với category `script` sẵn có.
- **FR-009**: Biên nhận MUST nêu tên cơ chế là chạy script và world đã dùng (bất biến #4: không thay thế ngầm).
- **FR-010**: Khi debugger gỡ, tab đóng hoặc điều hướng làm mất hợp lệ, trạng thái script MUST được vứt đi sạch (bất biến #9).
- **FR-011**: Spec này MUST NOT thêm quyền Chrome mới; dùng `chrome.debugger` sẵn có.
- **FR-012**: Việc chạy script MUST NOT chạy tiếp sau Stop; và MUST NOT tự thử lại sau khi đã gửi (bất biến #3 theo tinh thần chung).
- **FR-013**: Ràng buộc cố định của `AGENTS.md` về "phiên agent không có page script" MUST được sửa thành "phiên agent có page script nhưng luôn xác nhận"; bất biến #11 giữ nguyên ý nghĩa.

### Key Entities

- **Script Run**: một lần chạy — mã, world, tab/khung đích, kết quả, giới hạn đã áp.
- **Script Confirmation**: hộp xác nhận — nội dung script, world, tab đích, lựa chọn của người dùng.
- **World**: `isolated` (mặc định an toàn) hoặc `main` (đụng JS của trang).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% lần chạy script đều có xác nhận người dùng, ở mọi chế độ; không có đường bỏ qua.
- **SC-002**: Script chạy vô hạn bị dừng theo hạn mức trong một khoảng thời gian giới hạn chốt ở plan; tab không bị treo.
- **SC-003**: Kết quả script vượt hạn mức bị cắt và có nêu rõ; secret bị che trong 100% trường hợp kiểm thử.
- **SC-004**: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; có unit test trên payload CDP ghi lại cho phần biến đổi kết quả thuần.
- **SC-005**: `pnpm autorun permission-warnings` cho 0 cảnh báo cài đặt mới.
- **SC-006**: `AGENTS.md` đã được cập nhật đúng như FR-013 và không còn câu "phiên agent không có page script".

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

- **Protocol**: `src/browser-control/protocol/catalogue.ts` (thêm tool `script`, capability `eval`), `schemas.ts` (schema: code, world, target tab/frame), `results.ts` (kiểu kết quả script).
- **Core**: `core/tools/` handler mới; dùng `Runtime.evaluate`/`callFunctionOn` qua `ProbeClient`/kênh CDP; xử lý `Runtime.terminateExecution` cho hạn mức.
- **Gating**: `core/interaction/gate.ts` — dùng category `script` sẵn có; đảm bảo không có nhánh Auto bỏ qua; `core/controller.ts` — bỏ việc gỡ `eval` cho phiên agent nhưng giữ cơ chế xác nhận.
- **Ranh giới/che**: `core/text.ts` + `core/redact.ts` cho kết quả script.
- **Host**: không đổi quyền; tận dụng `chrome.debugger` hiện có.
- **Docs**: `docs/browser-control/guarantees.md` (làm rõ #11), `docs/features/` (mô tả script cho agent), `AGENTS.md`, `PRIVACY.md` nếu kết quả script có thể tới model.

## Đề xuất cập nhật `AGENTS.md` *(đã chốt là có, có kiểm soát)*

- Bỏ câu **"The agent's sessions get no page script and no `devtools`."** → thay bằng: phiên agent **có** page script, nhưng **mỗi lần chạy đều được người dùng xác nhận ở mọi chế độ**; `devtools` (gửi CDP tùy ý) vẫn **không** cấp cho agent.
- Bất biến #11 giữ nguyên (script trang không chạy nếu chưa được người dùng chấp thuận) — nay được thực thi thật.
- Ghi rõ `eval`/`devtools` trước đây bị gỡ; nay chỉ `eval` (script) được mở, có cổng xác nhận; `devtools` vẫn đóng.

## Assumptions

- Mặc định world là `isolated` khi agent không chỉ định; nhưng agent **được phép** chọn `main`.
- "chạy console" của người dùng được hiểu là **chạy JS như trong console** (Runtime.evaluate), không phải mở DevTools.
- Tool `script` chỉ chạy trên http/https và trang điều khiển được; trang bị chặn/không điều khiển được bị từ chối như các tool khác.
- Hạn mức thời gian và kích thước chốt khi lập plan.
- Ngôn ngữ spec: tiếng Việt.
