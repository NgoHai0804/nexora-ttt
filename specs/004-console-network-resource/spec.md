# Feature Specification: Đọc console, network và resource của trang

**Feature Branch**: `004-console-network-resource`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Yêu cầu người dùng: "Agent có thể viết script và chạy console, đọc network, đọc resource web, đề xuất thêm tool mới nếu bạn thấy cần thiết" — phần đọc console/network/resource. Đây là spec đầu của chuỗi 004–009; xem `specs/007-page-script` cho phần chạy script.

**Phụ thuộc**: không. Đây là spec nền, các spec sau (005–009) giả định spec này đã xong.

## Bối cảnh

Lớp điều khiển trình duyệt hiện chỉ đọc DOM/AX (`src/browser-control/probe/source.ts`), không có cách đọc console, network hay tài nguyên trang. Vì vậy khi một thao tác "có vẻ đã gửi nhưng trang không đổi", agent không có cách nào biết lý do (ví dụ form POST trả 400, một JS exception chặn handler, một request bị CORS chặn). Spec này thêm ba khả năng quan sát chỉ-đọc để agent tự chẩn đoán.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Đọc console để hiểu vì sao thao tác hỏng (Priority: P1)

Agent thao tác một nút, biên nhận nói đã gửi input nhưng trang không phản ứng. Agent gọi một tool đọc các thông điệp console và exception gần đây của tab, nhận về danh sách đã che secret, và thấy một exception ngay sau cú click — đủ để đổi cách xử lý (ví dụ chờ một script khác nạp xong) thay vì lặp lại cú click.

**Why this priority**: Đây là giá trị lớn nhất và ít rủi ro nhất. Nó biến "thao tác không hiệu quả" từ bế tắc thành dữ liệu chẩn đoán, mà không thay đổi trang và không cần xác nhận người dùng.

**Independent Test**: Mở một fixture page cố tình log một exception khi bấm nút; cho agent bấm nút rồi gọi tool đọc console; xác nhận nội dung exception trả về model, có che secret, và giới hạn đúng.

**Acceptance Scenarios**:

1. **Given** tab đang mở và có log/exception, **When** agent đọc console, **Then** nhận về các mục gần đây kèm level, nội dung, thời điểm và nguồn (url/dòng), trong giới hạn cho phép.
2. **Given** log chứa một token/secret đã biết, **When** agent đọc console, **Then** giá trị đó bị che trong kết quả.
3. **Given** console đã trôi qua nhiều mục hơn hạn mức, **When** agent đọc console, **Then** kết quả nêu rõ đã cắt bớt (degrade loudly), không im lặng.

---

### User Story 2 - Đọc network để kiểm chứng request/response (Priority: P1)

Agent điền và gửi một form, trang báo "có lỗi". Agent liệt kê các request mạng gần đây, thấy một POST trả 422, và đọc response body (JSON) để biết trường nào sai, rồi sửa và gửi lại.

**Why this priority**: Song song với US1 và cũng chỉ-đọc. Nó là cách trực tiếp để xác minh "trang có phản ứng" một cách có ý nghĩa (bất biến #5), tách khỏi "đã gửi input".

**Independent Test**: Fixture page gọi một API trả JSON lỗi; cho agent gọi tool liệt kê request, rồi đọc body của request đó; xác nhận metadata và body khớp, header nhạy cảm bị che/không trả.

**Acceptance Scenarios**:

1. **Given** tab vừa phát sinh request, **When** agent liệt kê network, **Then** nhận về method, url, status, mime, loại tài nguyên và thời gian của từng request, trong giới hạn.
2. **Given** một request có response body dạng text/JSON, **When** agent yêu cầu đọc body, **Then** nhận về nội dung (đã che secret) hoặc nêu rõ vì sao không lấy được (đã bị dọn, là nhị phân, đang stream).
3. **Given** request/response chứa header `Authorization`, `Cookie` hoặc `Set-Cookie`, **When** agent đọc network, **Then** các giá trị này bị che hoặc không trả về.

---

### User Story 3 - Đọc tài nguyên trang (Priority: P2)

Agent cần nguồn thô của trang (HTML, một file JS, một khối JSON nhúng) mà bản đọc Markdown của DOM không thể hiện đủ. Agent đọc resource tree của tài liệu và lấy nội dung một tài nguyên theo url.

**Why this priority**: Hữu ích nhưng chồng lấn một phần với đọc body trong network; xếp P2 để không chặn MVP.

**Independent Test**: Fixture page nhúng một khối JSON trong thẻ script; cho agent liệt kê resource tree và đọc nội dung tài nguyên đó.

**Acceptance Scenarios**:

1. **Given** tab đã nạp xong, **When** agent đọc resource tree, **Then** nhận về danh sách url/mime/loại của tài nguyên tài liệu, trong giới hạn.
2. **Given** một url tài nguyên tồn tại, **When** agent đọc nội dung, **Then** nhận về nội dung dạng text (đã che secret) hoặc nêu rõ vì sao không lấy được.

---

### User Story 4 - Mọi thứ có hạn mức và vứt đi được (Priority: P2)

Bộ đệm console/network là hữu hạn; khi điều hướng, gỡ debugger hoặc đóng tab, bộ đệm được dọn sạch. Kết quả nói rõ khi bị cắt ngắn.

**Why this priority**: Đây là điều kiện để các US trên không phá bất biến #7 (degrade loudly), #8 (bounded), #9 (state disposable).

**Independent Test**: Nạp một trang phát sinh hàng nghìn log; xác nhận bộ đệm giữ trong hạn mức; điều hướng rồi đọc lại thì bộ đệm đã sạch.

**Acceptance Scenarios**:

1. **Given** trang phát sinh log/request vượt hạn mức, **When** agent đọc, **Then** bộ đệm vẫn trong hạn mức và kết quả nêu rõ phần bị cắt.
2. **Given** có dữ liệu trong bộ đệm, **When** debugger gỡ hoặc tab đóng, **Then** bộ đệm bị dọn và lần đọc sau bắt đầu từ rỗng; điều hướng **không** dọn bộ đệm (để đọc được request của một form POST vừa điều hướng).

---

### Edge Cases

- Bộ đệm rỗng (chưa có log/request): trả về danh sách rỗng kèm ghi chú, không lỗi.
- Response body đã bị trình duyệt dọn hoặc không có: nêu rõ lý do, không đoán.
- Body nhị phân/hình ảnh/stream (SSE, WebSocket): nêu rõ không phải text, không trả nội dung.
- Body rất lớn: cắt theo hạn mức và nêu rõ đã cắt.
- Response "opaque"/CORS: chỉ có metadata, không có body.
- Request do service worker hoặc iframe con phát sinh: nêu nguồn nếu phân biệt được, không giả định thuộc khung chính.
- Log "ồn" (hàng nghìn mục): giữ mục mới nhất trong hạn mức.
- Che secret: token, cookie, header nhạy cảm, số thẻ, mã một lần.
- Tab ở nền bị throttle: vẫn đọc được bộ đệm đã ghi, nêu rõ nếu không có gì mới.
- Trang không điều khiển được / debugger đã gỡ: lỗi có kiểu như các tool khác.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Lớp MUST có tool đọc các thông điệp console/exception gần đây của tab, có tham số lọc theo level, mốc thời gian và số lượng, mặc định trong hạn mức.
- **FR-002**: Lớp MUST có tool liệt kê các request mạng gần đây (method, url, status, mime, loại tài nguyên, thời gian) trong hạn mức.
- **FR-003**: Lớp MUST có khả năng đọc response body của một request khi body là text và còn khả dụng; nếu không, MUST nêu rõ lý do.
- **FR-004**: Lớp MUST có tool liệt kê resource tree của tài liệu và đọc nội dung một tài nguyên theo url, trong hạn mức.
- **FR-005**: Mọi nội dung trả về từ console/network/resource MUST được che secret trước khi tới model.
- **FR-006**: Header `Authorization`, `Cookie` và `Set-Cookie` MUST bị che hoặc không trả về; các header khác trả về nếu hữu ích.
- **FR-007**: Nội dung trang (log, header, body, tài nguyên) khi tới model MUST nằm trong ranh giới page-content và MUST được defuse như mọi nội dung trang khác.
- **FR-008**: Mọi tool trong spec này MUST là chỉ-đọc: chụp trạng thái KHÔNG được làm thay đổi trang (bất biến #6).
- **FR-009**: Bộ đệm console/network MUST hữu hạn theo số mục và số ký tự; khi trả về phần đã cắt, MUST nêu rõ (bất biến #7).
- **FR-010**: Bộ đệm MUST được dọn sạch khi service worker khởi động lại, debugger gỡ hoặc tab đóng (bất biến #9). Bộ đệm **KHÔNG** bị dọn khi điều hướng: một form POST điều hướng vẫn phải đọc được chính request của nó; bộ đệm vẫn là thứ vứt đi vì có hạn mức và bị dọn khi detach, và mỗi mục mang URL của tài liệu đã phát sinh nó.
- **FR-011**: Các tool này MUST tuân khóa-mỗi-tab hiện có: không xen vào giữa một hành động đang chạy trên cùng tab.
- **FR-012**: Các tool này MUST nằm trong tool catalogue của lớp, được đánh dấu chỉ-đọc, và MUST được cung cấp cho phiên agent như mọi tool chỉ-đọc khác.
- **FR-013**: Spec này MUST NOT thêm quyền Chrome mới; việc thu thập dùng các miền CDP sẵn có trong kênh `chrome.debugger` (không thêm cảnh báo cài đặt).
- **FR-014**: Vì nội dung console/network (đã che secret) có thể rời trình duyệt để tới model, `PRIVACY.md` MUST được cập nhật để nói rõ điều này.
- **FR-015**: Giới hạn cụ thể (số mục, số ký tự, kiểu mime được đọc body) MUST có giá trị mặc định hợp lý và MUST được kể trong kết quả khi bị áp.

### Key Entities

- **ConsoleEntry**: một thông điệp console/exception — level, nội dung (đã che secret), thời điểm, nguồn (url/dòng) nếu có.
- **NetworkEntry**: một request mạng — method, url, status, mime, loại tài nguyên, thời gian, và cờ cho biết có body đọc được hay không.
- **ResourceEntry**: một tài nguyên của tài liệu — url, mime, loại; kèm khả năng lấy nội dung text.
- **Bộ đệm quan sát (Observation Buffer)**: bộ đệm hữu hạn theo tab cho console/network; bị dọn theo bất biến #9.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% kết quả console/network/resource trả về model có secret (đã biết) bị che; kiểm thử với token/cookie/header nhạy cảm đạt.
- **SC-002**: Trong một kịch bản form lỗi, agent xác định đúng request và status lỗi từ nội dung network mà không cần người dùng can thiệp.
- **SC-003**: Bộ đệm giữ trong hạn mức dù trang phát sinh hàng nghìn log/request; kết quả nêu rõ khi bị cắt.
- **SC-004**: Sau điều hướng hoặc gỡ debugger, lần đọc kế tiếp bắt đầu từ bộ đệm sạch (không rò dữ liệu phiên trước).
- **SC-005**: `pnpm autorun permission-warnings` cho 0 cảnh báo cài đặt mới so với bản trước.
- **SC-006**: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; có unit test trên payload CDP ghi lại cho phần biến đổi dữ liệu thuần.

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

- **Protocol**: `src/browser-control/protocol/catalogue.ts` (thêm tool `console`, `network`, `resource`), `schemas.ts` (schema tham số), `results.ts` (kiểu dữ liệu trả về).
- **Core/perception**: module mới thu và giữ bộ đệm console/network (`core/perception/`), nơi giải mã payload CDP thành entry.
- **Core/tools**: handler mới cho ba tool, đăng ký ở `core/tools/index.ts`.
- **Host**: `host/connection.ts` đăng ký `Log.enable`, `Runtime.enable`, `Network.enable` khi attach và fan-out sự kiện; tôn trọng vòng đời detach.
- **Đọc resource**: dùng `Page.getResourceTree`/`Page.getResourceContent` qua kênh CDP sẵn có.
- **Controller**: dọn bộ đệm ở các điểm đã dọn trạng thái (detach, navigation, session end).
- **Docs**: `docs/browser-control/overview.md`, `docs/browser-control/agent-boundary.md` nếu cần; thêm trang `docs/features/` mô tả việc agent đọc console/network; `PRIVACY.md`.

## Đề xuất cập nhật `AGENTS.md`

Không đổi bất biến nào. Cần chỉnh mô tả để phản ánh năng lực quan sát mới:

- Mục mô tả lớp: thêm "đọc console, network và tài nguyên trang" vào danh sách việc lớp làm.
- Mục **Structure**: thêm các module perception mới.
- Ghi rõ `PRIVACY.md` **buộc cập nhật** vì nội dung (đã che secret) rời trình duyệt tới model.

## Assumptions

- Ba tool là **chỉ-đọc**, không cần xác nhận người dùng; chúng chỉ chạy khi agent gọi.
- Body chỉ đọc khi là text; nội dung nhị phân/stream được nêu rõ là không trả.
- Header nhạy cảm bị che/không trả; các header khác trả nếu hữu ích cho chẩn đoán.
- Không có thiết lập riêng để bật/tắt ba tool này (người dùng chọn "có, kèm che secrets" trong phiên làm rõ); việc kiểm soát là ở chỗ agent quyết định gọi.
- **Giá trị mặc định** (chốt ở plan, đã hiện thực): console tối đa 500 mục, mỗi mục ≤ 2.000 ký tự, trả 50 mục mới nhất (tối đa 200); network tối đa 500 request, trả 50 (tối đa 200); body và resource content tối đa 20.000 ký tự; resource tree tối đa 200 tài nguyên.
- **Địa chỉ request** hiển thị dạng origin + path, bỏ query/fragment/userinfo (cùng quy tắc `requestUrl` của evidence).
- **Header** nhạy cảm (`authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `x-auth-token`, `x-csrf-token`, `x-xsrf-token`, `api-key`, `apikey`) bị che; header khác in ở view `body`.
- **Body/resource nhị phân** (base64) không được trả; nêu rõ lý do bằng lỗi có kiểu `CAPTURE_FAILED`.
- Ngôn ngữ spec: tiếng Việt, như 001–003.
