# Feature Specification: Cầu nối MCP cho lớp điều khiển trình duyệt

**Feature Branch**: `013-mcp-bridge`

**Created**: 2026-12-18

**Status**: Draft

**Input**: Nghiên cứu và đặc tả cầu nối MCP để ứng dụng bên ngoài (Claude Desktop/Code, Cursor, ...) dùng lớp điều khiển trình duyệt của Nexora qua MCP (Model Context Protocol), có xác thực, chia sẻ tab chủ động, thẻ duyệt trong side panel, cấu hình trong Settings, tài liệu và kiểm thử.

**Phụ thuộc**: `specs/004-console-network-resource` (console/network/resource), `specs/007-page-script` (script theo chính sách ghi), `specs/008-selector-point-targets` (selector, point, screenshot), `AGENTS.md` (bất biến của lớp, cấu trúc và quy tắc làm việc), `src/extension/permissions.ts` (chế độ quyền và quy tắc site).

## Clarifications

### Session 2026-12-18

- Q: Cầu nối MCP mở ra những gì cho ứng dụng bên ngoài? → A: **Chỉ lớp điều khiển trình duyệt** (các tool `snapshot`, `find`, `read`, `click`, ...); **không** mở agent/model của extension.
- Q: Kiến trúc kết nối giữa MCP client, bridge và extension? → A: **Bridge stdio + WebSocket localhost**: MCP client tự spawn tiến trình bridge (stdio); bridge mở WebSocket chỉ trên `127.0.0.1`; extension **chủ động kết nối ra** khi bật MCP trong Settings.
- Q: Tab nào được chia sẻ cho phiên MCP? → A: **Người dùng chủ động chia sẻ tab** từ UI extension; tab do chính MCP mở (`tabs open`/`navigate`) tự động thuộc phiên.
- Q: Xử lý thao tác ghi của MCP thế nào? → A: **Theo Ask/Auto + thẻ duyệt trong side panel**: Ask là mặc định nên hiện thẻ duyệt trong side panel (có báo hiệu để người dùng mở panel), lời gọi chờ tới khi duyệt/hủy; Auto hoặc site Allow tự chạy; site Ask luôn hỏi; thanh toán/cấp quyền/prompt dialog luôn là bước người dùng.
- Q: Phiên MCP được dùng capability nào? → A: **core + selector + vision + eval + files**; `files` chỉ nhận **bytes/base64** (không cho đường dẫn đĩa); **không** có `human`/`ask_user`; `devtools` luôn tắt.
- Q: Tiến trình bridge dùng thư viện gì? → A: **Chỉ dùng `ws`** cho WebSocket; phần MCP stdio tự viết (mỏng, chỉ chuyển tiếp); schema tool vẫn sinh từ extension bằng `argsJsonSchema`.
- Q: Extension và bridge xác thực nhau thế nào? → A: **Extension sinh token** (lưu `chrome.storage.local`) + nút **Copy cấu hình MCP**; bridge kiểm tra Origin `chrome-extension://<id>` và token trong message đầu tiên (không đặt token trên URL).
- Q: Người dùng lấy bridge bằng cách nào? → A: **Đóng gói npm, chạy bằng `npx`**.
- Q: Có cho phép nhiều MCP client kết nối cùng lúc không? → A: **Một kết nối MCP tại một thời điểm**; bridge thứ hai bị từ chối kèm thông báo rõ.
- Q: Điều khiển MCP nằm ở đâu trong giao diện? → A: **Settings → MCP** (bật/tắt, port, token, Copy cấu hình, trạng thái, danh sách tab chia sẻ) **+ side panel** (nút chia sẻ/bỏ chia sẻ tab hiện tại, thẻ duyệt của MCP); icon extension hiện badge khi có thẻ đang chờ.
- Q: Tên tool MCP giữ nguyên hay thêm tiền tố? → A: **Giữ nguyên tên của layer** (`snapshot`, `find`, `read`, `click`, ...).
- Q: Khi `file-guard` chặn `package.json` lồng nhau và `pnpm-workspace.yaml`, gói npm của bridge đặt ở đâu? → A: **Thư mục `mcp-bridge/` trong repo này** cho mã nguồn và test; `mcp-bridge/package.json` (tên, `bin`, dependency `ws`) và `pnpm-workspace.yaml` do **maintainer** thêm ở bước/issue riêng; root `package.json` chỉ thêm `ws` vào `devDependencies` cho dev/test (không vào `dependencies`, nên không lên Settings → About); release publish gói từ thư mục đó.
- Q: Khi ứng dụng ngoài thao tác trên một tab, trang có hiện chỉ báo trực quan như agent không? → A: **Chỉ dùng viền sáng hiện có** (`PageBorder` acting/flash) theo cài đặt `pageBorder`; **không** thêm con trỏ chuyển động như agent.
- Q: Khi service worker khởi động lại trong lúc MCP client vẫn mở, tab đã chia sẻ được khôi phục thế nào? → A: **Khôi phục tự động trong cùng phiên trình duyệt** từ `chrome.storage.session` nếu tab còn mở và vẫn được phép; ref, ảnh chụp, thẻ duyệt cũ **không** khôi phục; đóng trình duyệt/tải lại tiện ích thì phải chia sẻ lại.

`unresolved_clarifications: 0`.

## Bối cảnh

Hiện hệ thống **chưa có MCP**: `AGENTS.md` xếp cầu nối MCP ngoài phạm vi bản đầu tiên, và không có cách nào để bên ngoài tiện ích điều khiển lớp hoặc agent. Lớp điều khiển trình duyệt đã được chuẩn bị cho việc này:

- Mọi request là JSON thuần; tool có schema zod và JSON Schema sẵn (`src/browser-control/protocol/catalogue.ts`, `argsJsonSchema`), nên cầu nối MCP sau này có thể chuyển tiếp lời gọi nguyên vẹn và sinh định nghĩa tool từ schema.
- `Session.call` (`src/browser-control/core/controller.ts:789`) là một cửa duy nhất; controller chạy trong service worker của tiện ích.
- Ràng buộc cố định: lớp là một phần của tiện ích Chrome, **không** có CLI/daemon/socket riêng, **không** remote CDP; `chrome.debugger` là cách duy nhất tới CDP; không có model trong lớp; `src/browser-control/**` không import ra ngoài.
- Service worker MV3 không thể tự mở cổng lắng nghe, nên bên ngoài muốn nói chuyện với tiện ích phải qua một tiến trình cầu nối cục bộ.

Feature này thêm cầu nối MCP đầu tiên, chỉ mở lớp điều khiển trình duyệt. Agent và side panel chat hiện có không đổi hành vi.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Kết nối MCP client và đọc trang (Priority: P1)

Người dùng bật MCP trong Settings → MCP, bấm **Copy cấu hình MCP**, dán vào cấu hình MCP của ứng dụng bên ngoài (Claude Desktop/Code, Cursor, ...), rồi mở ứng dụng đó. Tiến trình bridge chạy bằng `npx`, kết nối tới extension qua localhost; ứng dụng thấy danh sách tool của lớp điều khiển trình duyệt và gọi được các tool như `snapshot`, `read`, `console`, `network`, `resource`, `screenshot` trên tab do chính nó mở.

**Why this priority**: Đây là giá trị cốt lõi và là MVP: một ứng dụng ngoài điều khiển được trình duyệt qua MCP một cách an toàn, không cần cài native host.

**Independent Test**: Bật MCP, dùng cấu hình đã copy để chạy một MCP client (thật hoặc giả lập trong kiểm thử) với bridge; xác nhận kết nối được xác thực, `tools/list` trả đúng danh sách tool và tên giống layer, và một chuỗi `tabs open`/`navigate` → `snapshot`/`read`/`screenshot` trả kết quả đúng cho client.

**Acceptance Scenarios**:

1. **Given** MCP đang tắt (mặc định), **When** người dùng mở Settings → MCP, **Then** thấy công tắc đang tắt, cổng, token và nút Copy cấu hình, trạng thái "đang tắt".
2. **Given** người dùng đã bật MCP và bridge chạy với cấu hình đã copy, **When** MCP client gửi `server/discover`/`tools/list` (giao thức `2026-07-28`) hoặc `initialize`/`tools/list` (client legacy), **Then** extension nhận kết nối, phiên layer MCP được tạo, và danh sách tool gồm đúng tên các tool layer có sẵn theo capability của phiên (không thêm tiền tố, không thiếu tool).
3. **Given** phiên MCP đang kết nối, **When** client mở tab mới bằng `tabs open`/`navigate` rồi gọi `snapshot`, `read` và `screenshot`, **Then** client nhận văn bản quan sát/nội dung trang và ảnh PNG của tab đó; lỗi của layer được trả về cho client dưới dạng lỗi tool có mã và thông điệp rõ ràng.
4. **Given** bridge nhận kết nối với Origin không phải extension hoặc token sai, **When** kết nối mở, **Then** bridge từ chối và đóng kết nối; không có lời gọi tool nào được chuyển tới extension.
5. **Given** MCP client gửi hủy một lời gọi đang chạy (`notifications/cancelled`), **When** lời gọi chưa gửi input tới trang, **Then** lời gọi dừng trước khi gửi; nếu đã gửi input thì không gửi lại và kết quả phản ánh đúng những gì đã xảy ra.

---

### User Story 2 - Chia sẻ tab hiện có và thao tác trên đó (Priority: P1)

Người dùng đang mở một trang web đã đăng nhập và muốn ứng dụng ngoài làm việc trên chính tab đó. Người dùng bấm chia sẻ tab hiện tại trong side panel; tab xuất hiện trong danh sách tab đã chia sẻ ở Settings → MCP; MCP client thấy tab đó trong `tabs list` và thao tác được trên nó. Khi người dùng bỏ chia sẻ hoặc đóng tab, phiên MCP không còn chạm được tab đó. Các tab khác của trình duyệt không được chia sẻ thì MCP không thấy nội dung và không thao tác được.

**Why this priority**: Điều khiển tab đã đăng nhập là lý do chính dùng tiện ích trong trình duyệt thật; đồng thời phải giữ nguyên nguyên tắc người dùng quyết định tab nào ứng dụng ngoài được chạm.

**Independent Test**: Mở hai tab; chia sẻ một tab từ side panel; xác nhận `tabs list` của MCP chỉ gồm tab đã chia sẻ (và tab MCP tự mở), MCP đọc/click được trên tab đã chia sẻ, không thao tác được trên tab kia; bỏ chia sẻ rồi xác nhận MCP nhận lỗi có kiểu khi cố thao tác lại.

**Acceptance Scenarios**:

1. **Given** MCP đang bật và có một tab http(s) đang mở, **When** người dùng bấm chia sẻ tab hiện tại trong side panel, **Then** tab đó vào phiên MCP, hiện trong danh sách tab đã chia sẻ ở Settings → MCP, và MCP gọi được `snapshot`/`read` trên tab đó.
2. **Given** tab đã được chia sẻ, **When** người dùng bấm bỏ chia sẻ (ở side panel hoặc Settings → MCP) hoặc đóng tab, **Then** tab rời phiên, bị gỡ khỏi danh sách, và mọi lời gọi sau đó tới tab đó nhận lỗi "tab không thuộc phiên" thay vì tự gắn lại.
3. **Given** trình duyệt có nhiều tab nhưng chỉ một tab được chia sẻ, **When** MCP gọi `tabs list`, **Then** tab không chia sẻ chỉ được nêu là ngoài phiên (kèm lý do) và MCP không đọc/không thao tác được trên nó.
4. **Given** tab do MCP mở bằng `tabs open` hoặc `navigate`, **When** tab xuất hiện, **Then** tab tự động thuộc phiên MCP mà không cần người dùng chia sẻ thêm.
5. **Given** tab đã chia sẻ đang ở một site bị người dùng chặn, **When** MCP cố thao tác, **Then** lớp từ chối theo chính sách URL hiện có như với agent.

---

### User Story 3 - Quyền ghi và thẻ duyệt trong side panel (Priority: P1)

Ứng dụng ngoài gọi một thao tác có thể thay đổi trang (ví dụ bấm nút gửi, xóa, chạy script). Ở chế độ Ask (mặc định) hoặc trên site người dùng đặt Ask, thẻ duyệt hiện trong side panel và icon extension có badge báo đang chờ; lời gọi chờ cho tới khi người dùng Duyệt hoặc Từ chối. Ở chế độ Auto hoặc trên site đặt Allow, thao tác tự chạy. Thanh toán, cấp quyền truy cập và hộp thoại `prompt` của trang luôn là bước người dùng làm, không có nút Approve. MCP không thể đổi chế độ quyền, quy tắc site hay capability.

**Why this priority**: Cho phép MCP làm việc thật mà vẫn giữ quyền quyết định của người dùng như với agent; đây là điều kiện để tính năng dùng được trên trang thật.

**Independent Test**: Với một MCP client và một tab đã chia sẻ, gọi một thao tác ghi ở chế độ Ask: xác nhận chưa có input nào được gửi, thẻ hiện trong side panel + badge; Duyệt thì thao tác chạy, Từ chối thì không có gì được gửi. Đặt site Allow hoặc Auto thì thao tác chạy không cần thẻ. Gọi thanh toán/cấp quyền/prompt dialog thì không có thẻ Approve và không được gửi.

**Acceptance Scenarios**:

1. **Given** chế độ Ask (mặc định), **When** MCP gọi một thao tác được phân loại là ghi (submit/delete/upload/script), **Then** chưa có input nào được gửi, thẻ duyệt hiện trong side panel (kèm loại, hành động, đích, site, mục đích), badge trên icon extension sáng, và lời gọi chờ câu trả lời.
2. **Given** thẻ duyệt đang mở, **When** người dùng bấm Duyệt, **Then** thao tác được gửi đi và MCP nhận biên nhận/kết quả như lớp báo; **When** người dùng bấm Từ chối, **Then** không có gì được gửi và MCP nhận kết quả thất bại rõ ràng.
3. **Given** chế độ Auto hoặc site được người dùng đặt Allow, **When** MCP gọi thao tác ghi, **Then** thao tác chạy không cần thẻ; **Given** site được đặt Ask, **Then** thẻ vẫn hiện dù ở chế độ Auto.
4. **Given** một thao tác là thanh toán, cấp quyền truy cập hoặc hộp thoại `prompt` của trang, **When** MCP gọi, **Then** không có thẻ Approve, thao tác không được gửi, và MCP nhận lỗi "bước của người dùng" kèm lý do/đích/site để ứng dụng hướng dẫn người dùng.
5. **Given** thẻ duyệt đang chờ, **When** MCP gửi hủy hoặc ngắt kết nối, hoặc người dùng tắt MCP, **Then** thẻ bị rút, badge tắt (nếu không còn thẻ), không có gì được gửi, và lời gọi kết thúc rõ ràng.
6. **Given** MCP cố gọi `ask_user`, hoặc truyền đường dẫn đĩa cho `upload`, **When** gọi, **Then** bị từ chối: phiên MCP không có `human` và `upload` chỉ nhận bytes/base64.

---

### User Story 4 - Vòng đời kết nối, một client và khôi phục (Priority: P2)

Chỉ một phiên MCP hoạt động tại một thời điểm; client thứ hai không kết nối được (bridge thứ hai dùng cùng cổng không bind được và thoát với lỗi rõ). Khi bridge thoát, client ngắt, hoặc người dùng tắt MCP, phiên đóng và mọi tab được nhả. Khi Chrome tạm dừng service worker hoặc khởi động lại tiện ích, bridge giữ kết nối MCP với client và extension tự kết nối lại; phiên layer mới được tạo, ref cũ không còn dùng được, và lời gọi trong lúc chưa kết nối nhận lỗi rõ ràng thay vì treo.

**Why this priority**: Service worker MV3 bị Chrome tắt bất cứ lúc nào; không xử lý vòng đời sẽ làm MCP "treo" hoặc dùng ref cũ sai.

**Independent Test**: Kết nối một MCP client; mở một MCP client thứ hai (bridge thứ hai dùng cùng cổng) và xác nhận bridge thứ hai không bind được cổng, báo lỗi rõ và thoát; nếu bridge nhận thêm kết nối extension thứ hai thì từ chối. Ngắt kết nối/tắt MCP và xác nhận tab được nhả, thẻ bị rút. Khởi động lại service worker (hoặc mô phỏng) và xác nhận extension tự kết nối lại, ref cũ bị từ chối có kiểu, và lời gọi trong lúc mất kết nối nhận lỗi rõ ràng.

**Acceptance Scenarios**:

1. **Given** một MCP client đang kết nối, **When** một MCP client thứ hai spawn bridge thứ hai dùng cùng cổng (hoặc một kết nối extension thứ hai tới bridge đang phục vụ), **Then** bridge thứ hai không bind được cổng và thoát với lỗi rõ; kết nối thứ hai tới bridge bị từ chối; phiên hiện tại không bị ảnh hưởng.
2. **Given** phiên MCP đang có tab chia sẻ, **When** MCP client ngắt kết nối, bridge thoát, hoặc người dùng tắt MCP, **Then** phiên layer đóng, tab được nhả (gỡ debugger nếu không phiên nào khác giữ), thẻ đang chờ bị rút, và không có lời gọi MCP nào chạy tiếp.
3. **Given** extension chưa chạy hoặc MCP đang tắt, **When** MCP client gọi một tool, **Then** bridge trả lỗi rõ ràng "extension chưa kết nối" (không treo vô hạn) và không đệm lời gọi để chạy sau.
4. **Given** service worker bị Chrome tắt rồi khởi động lại trong lúc MCP client vẫn mở, **When** extension kết nối lại, **Then** phiên layer mới được tạo; ref từ phiên cũ bị từ chối bằng lỗi có kiểu; thẻ cũ đã bị rút; và tab đã chia sẻ được khôi phục theo quyết định ở FR-016.
5. **Given** người dùng bấm tạo token mới trong Settings → MCP, **When** token đổi, **Then** kết nối bridge đang dùng token cũ bị đóng, phiên cũ đóng, và cấu hình copy ra dùng token mới.

---

### User Story 5 - Quản lý cấu hình MCP và tài liệu (Priority: P2)

Người dùng quản lý MCP hoàn toàn trong Settings → MCP: bật/tắt, xem/đổi cổng, xem/đổi token, copy cấu hình sẵn sàng dán vào ứng dụng ngoài, xem trạng thái kết nối và danh sách tab đã chia sẻ. Tài liệu mô tả tính năng, cách cài và giới hạn; cài đặt mặc định vẫn tắt.

**Why this priority**: Cần cho người dùng thật tự thiết lập mà không đọc mã nguồn; nhưng sau MVP vẫn dùng được.

**Independent Test**: Trong Settings → MCP, bật MCP, đổi cổng, tạo token mới, copy cấu hình và dán vào MCP client; kiểm tra trạng thái cập nhật đúng (đang tắt, đang chờ bridge, đã kết nối, lỗi xác thực/cổng). Kiểm tra mọi nhãn mới có ở bốn ngôn ngữ và tài liệu mô tả đúng.

**Acceptance Scenarios**:

1. **Given** cài mới, **When** mở Settings → MCP, **Then** MCP đang tắt, không có kết nối nào được thử, và không có quyền Chrome mới hay cảnh báo cài đặt mới.
2. **Given** MCP đang bật, **When** người dùng đổi cổng hoặc tạo token mới, **Then** cấu hình copy ra phản ánh giá trị mới, kết nối cũ (nếu có) bị đóng khi token đổi, và trạng thái hiển thị rõ đang chờ/đã kết nối/lỗi.
3. **Given** người dùng bấm Copy cấu hình MCP, **When** dán vào cấu hình MCP client hỗ trợ stdio, **Then** cấu hình chứa đủ lệnh chạy bridge bằng `npx`, cổng và token cần thiết, không chứa khoá API hay bí mật nào khác, và dùng được ngay không phải sửa tay.
4. **Given** danh sách tab đã chia sẻ trong Settings → MCP, **When** người dùng bỏ chia sẻ một tab ở đó, **Then** tab rời phiên MCP ngay và danh sách cập nhật.
5. **Given** giao diện ở bất kỳ ngôn ngữ nào trong bốn ngôn ngữ (en, zh_CN, zh_TW, vi), **When** mở Settings → MCP, side panel có thẻ duyệt MCP, **Then** mọi chuỗi mới hiển thị đúng ngôn ngữ đó.

---

### Edge Cases

- **Bridge chưa chạy / cổng bị chiếm**: extension không kết nối được thì vẫn giữ trạng thái "đang chờ" và thử lại có giới hạn; bridge không mở được cổng thì báo lỗi rõ và thoát.
- **Token sai hoặc Origin lạ**: bridge từ chối, đóng kết nối, không chuyển tiếp bất kỳ message nào trước khi xác thực xong.
- **MCP tắt giữa lúc đang gọi**: lời gọi bị hủy/rút thẻ; nếu input đã gửi thì kết quả báo đúng những gì đã xảy ra, không gửi lại.
- **Service worker bị tắt giữa lúc đang gọi**: bridge không nhận phản hồi; lời gọi kết thúc bằng lỗi rõ ràng (không báo thành công giả); sau khi kết nối lại, phiên mới, ref cũ bị từ chối có kiểu.
- **Chia sẻ/bỏ chia sẻ/đóng tab giữa lúc gọi**: lời gọi tới tab không còn trong phiên nhận lỗi `TAB_NOT_IN_SESSION`/tương đương; không tự gắn lại tab.
- **Người dùng gỡ debugger khỏi tab (thanh debugger của Chrome)**: giữ hành vi hiện có của lớp; tab phải được chia sẻ lại mới điều khiển tiếp.
- **Hộp thoại JavaScript của trang đang mở**: chỉ `handle_dialog` làm việc được trên tab đó; các tool khác nhận lỗi modal đang chờ như lớp hiện có.
- **File chooser đang chờ**: `upload` bằng bytes/base64 điền được file chooser; đường dẫn đĩa bị từ chối.
- **Nhiều lời gọi đồng thời**: giữ khóa theo tab của lớp; các lời gọi trên cùng tab xếp hàng, khác tab chạy song song theo đúng lớp.
- **Thẻ duyệt khi side panel đang đóng**: lời gọi chờ, badge sáng; người dùng mở side panel để duyệt/từ chối; MCP hủy hoặc ngắt kết nối thì thẻ bị rút.
- **Nhiều thẻ/thao tác trên cùng tab**: giữ luật modal của lớp (một prompt/người dùng tại một thời điểm trên một tab; tool khác trên tab đó nhận `MODAL_PENDING`).
- **Upload quá lớn / sai định dạng**: schema của lớp giới hạn số tệp (tối đa 20) và độ dài tên/mime nhưng không giới hạn chuỗi base64; message vượt hạn mức 16 MiB của bridge bị từ chối có lỗi, không làm sập tiến trình.
- **Kết quả lớn / ảnh screenshot**: kết quả đã có hạn mức của lớp; ảnh PNG trả một lần dưới dạng image content, không lặp lại base64 trong structured content.
- **Phiên bản MCP không hỗ trợ**: client `2026-07-28` khai phiên bản trong `_meta` từng request; client legacy thương lượng qua `initialize`; phiên bản không hỗ trợ nhận lỗi JSON-RPC `-32022` kèm danh sách phiên bản hỗ trợ thay vì đoán.
- **Tool không có trong danh sách / capability tắt**: từ chối có mã lỗi như lớp (`CAPABILITY_DISABLED`, tool không tồn tại), không tự bật capability.
- **Trang cố prompt injection**: nội dung trang vẫn là dữ liệu trong ranh giới không tin cậy như lớp hiện có; MCP client cũng không được cấp quyền thay đổi chính sách.
- **Khởi động lại trình duyệt**: phiên MCP và tab chia sẻ không sống qua lần khởi động lại; người dùng chia sẻ lại khi cần.
- **File-guard**: các tệp chỉ maintainer sửa (`AGENTS.md`, `entrypoints/`, manifest/quyền, `package.json` lồng nhau, `*.config.*`, `pnpm-workspace.yaml`, ...) không được PR đụng tới; nếu cần thì mở issue cho maintainer và ghi rõ trong tài liệu/kế hoạch.

## Requirements *(mandatory)*

### Functional Requirements

#### A. Phạm vi và kiến trúc

- **FR-001**: Hệ thống MUST chỉ mở **lớp điều khiển trình duyệt** qua MCP: các tool của layer và kết quả của chúng. Hệ thống MUST NOT mở agent, model, hội thoại, prompt hệ thống hay bất kỳ tool nào ngoài lớp. MCP server MUST chỉ khai báo capability `tools` (không resources, không prompts).
- **FR-002**: Hệ thống MUST cung cấp một tiến trình bridge Node chạy qua **stdio MCP** do MCP client spawn (đóng gói npm, chạy bằng `npx`), và một WebSocket server chỉ trên `127.0.0.1`; extension MUST chủ động mở kết nối WebSocket ra bridge khi MCP được bật. Bridge MUST chỉ chuyển tiếp message (ngoại lệ duy nhất: trả lời `ping` của MCP client tại bridge để giữ phiên stdio sống); định nghĩa tool MUST được sinh từ lớp bằng schema của layer. Hệ thống MUST NOT dùng native messaging, MUST NOT thêm quyền `nativeMessaging`, MUST NOT mở cổng lắng nghe trong extension, và MUST NOT dùng CDP từ xa hay bất kỳ entry point ngoài nào khác.
- **FR-003**: MCP MUST tắt theo mặc định. Người dùng MUST bật/tắt được trong Settings → MCP. Khi tắt, extension MUST không thử kết nối, không nhận phiên và không giữ kết nối.
- **FR-004**: Bridge MUST chỉ phụ thuộc `ws` cho WebSocket; phần giao thức MCP stdio MUST được cài đặt trong repo (không thêm SDK MCP). Lớp MUST giữ nguyên bất biến: không model trong lớp, không thêm tool/entry point cho lớp, `src/browser-control/**` không import ra ngoài và code MCP chỉ dùng lớp qua `src/browser-control/index.ts`.
- **FR-005**: Hệ thống MCP MUST hỗ trợ giao thức MCP hiện hành **`2026-07-28`** (stateless: mỗi request mang `_meta` `io.modelcontextprotocol/protocolVersion`/`clientCapabilities`; bắt buộc `server/discover`; `tools/list`, `tools/call`, `notifications/cancelled`; kết quả có `resultType: "complete"`, `server/discover`/`tools/list` có `ttlMs`/`cacheScope`) **và tương thích ngược** với client handshake `2025-11-25`/`2025-06-18` (`initialize`, `notifications/initialized`, `ping`); message không hợp lệ/không hỗ trợ MUST nhận lỗi JSON-RPC chuẩn (phiên bản không hỗ trợ: `-32022` kèm danh sách phiên bản hỗ trợ; client legacy gọi tool trước `initialize`: `-32010`; tool không có trong `tools/list`: `-32602`).
- **FR-006**: Tên tool MCP MUST giữ nguyên tên tool của layer (`snapshot`, `find`, `read`, `screenshot`, `console`, `network`, `resource`, `script`, `click`, `set`, `fill_form`, `type`, `press`, `hover`, `scroll`, `wait`, `navigate`, `tabs`, `upload`, `handle_dialog` — và chỉ những tool có trong catalogue và capability của phiên). `tools/list` MUST lấy mô tả và JSON Schema tham số từ đúng catalogue/schema của layer (`argsJsonSchema`), và chỉ liệt kê tool đang khả dụng. Tool chỉ-đọc MUST được đánh dấu chỉ-đọc khi layer xác định tĩnh như vậy; tool phụ thuộc tham số (`tabs`) MUST NOT bị đánh dấu chỉ-đọc sai.

#### B. Xác thực và bảo mật kết nối

- **FR-007**: Extension MUST sinh token ngẫu nhiên đủ mạnh (tạo khi bật MCP lần đầu hoặc khi bấm Copy cấu hình nếu chưa có), lưu trong `chrome.storage.local`, hiển thị/che hợp lý trong Settings → MCP, và có nút **tạo token mới**; token MUST NOT được ghi ra log hay trang web. Settings MUST có nút **Copy cấu hình MCP** tạo sẵn đoạn cấu hình MCP client dùng `npx` kèm cổng và token (không kèm bí mật nào khác).
- **FR-008**: Bridge MUST chỉ chấp nhận kết nối WebSocket có Origin là `chrome-extension://<id>` của Nexora và MUST yêu cầu token đúng được gửi trong **message xác thực đầu tiên** (không đặt token trên URL). Trước khi xác thực xong, bridge MUST NOT chuyển tiếp bất kỳ lời gọi tool nào; sai Origin/token MUST bị từ chối và đóng kết nối.
- **FR-009**: WebSocket server của bridge MUST chỉ bind trên loopback (`127.0.0.1`), cổng cấu hình được (mặc định cố định), MUST NOT bind `0.0.0.0`. Cổng bị chiếm hoặc lỗi khởi động MUST báo rõ ràng và thoát, không chạy mù.
- **FR-010**: Extension MUST hiển thị trạng thái kết nối MCP rõ ràng trong Settings → MCP: đang tắt, đang chờ bridge, đã kết nối, hoặc lỗi (xác thực/cổng/mất kết nối), kèm thông tin hành động được. Khi bật, extension MUST thử kết nối lại có giới hạn và tự phục hồi khi bridge xuất hiện lại.
- **FR-011**: Mọi kết quả MCP MUST giữ nguyên các biện pháp bảo vệ của lớp: che mật khẩu/thẻ/mã một lần, che header nhạy cảm, bọc nội dung trang trong ranh giới dữ liệu không tin cậy, không log token hay bí mật. Audit của lớp MUST ghi mỗi lời gọi MCP với tham số đã che như hiện có.
- **FR-012**: Hệ thống MUST chỉ cho phép **một phiên MCP tại một thời điểm**: extension chỉ mở một kết nối tới một bridge; bridge chỉ nhận một kết nối extension và từ chối kết nối thứ hai khi kết nối cũ còn sống; bridge thứ hai dùng cùng cổng MUST không bind được và báo lỗi rõ. Phiên đang hoạt động MUST không bị ảnh hưởng.

#### C. Phiên và tab

- **FR-013**: Khi bridge đã xác thực (`auth_ok`), extension MUST tạo một phiên layer dành riêng cho MCP với cấu hình cố định của tính năng (phiên này gắn với kết nối bridge, không phải "phiên giao thức" MCP — giao thức `2026-07-28` là stateless); khi client ngắt kết nối, bridge thoát, token bị tạo mới, hoặc MCP bị tắt, phiên MUST đóng, mọi thẻ duyệt đang chờ MUST bị rút, lời gọi đang chạy MUST được hủy theo `AbortSignal` (không gửi lại input đã gửi), và mọi tab của phiên MUST được nhả.
- **FR-014**: Tab chỉ vào phiên MCP bằng hai cách: (a) người dùng chủ động chia sẻ tab hiện tại từ side panel (và bỏ chia sẻ từ side panel hoặc Settings → MCP), hoặc (b) tab do chính phiên MCP mở (`tabs open`/`navigate`) tự động thuộc phiên. MCP MUST NOT có cách thêm tab có sẵn của người dùng vào phiên, MUST NOT đổi chính sách URL/quyền/capability, và MUST NOT thao tác trên tab ngoài phiên.
- **FR-015**: Settings → MCP MUST hiển thị danh sách tab đang chia sẻ cho MCP và cho phép bỏ chia sẻ từng tab; side panel MUST có điều khiển chia sẻ/bỏ chia sẻ tab hiện tại và cho biết tab hiện tại có đang được chia sẻ hay không.
- **FR-016**: Khi service worker khởi động lại trong lúc MCP vẫn bật, extension MUST tự khôi phục các tab đã chia sẻ cho MCP từ `chrome.storage.session` nếu tab còn mở và vẫn được phép; nếu không còn (đóng tab, bị chặn, hoặc đóng trình duyệt/tải lại tiện ích) thì tab MUST bị gỡ khỏi danh sách. Ref, ảnh chụp và thẻ duyệt cũ MUST NOT được khôi phục.
- **FR-017**: Tab rời phiên khi bị bỏ chia sẻ, bị đóng, hoặc khi phiên đóng; mọi lời gọi sau đó tới tab đó MUST nhận lỗi có kiểu như lớp (`TAB_NOT_IN_SESSION` hoặc tương đương) và MUST NOT tự gắn lại tab. Hành vi với tab bị chặn theo chính sách URL, tab bị người dùng gỡ debugger, và tab có hộp thoại/file chooser đang mở MUST giữ nguyên như lớp hiện có.


#### D. Tool, kết quả và hủy

- **FR-019**: Phiên MCP MUST có đúng các capability: `core`, `selector`, `vision`, `eval`, `files`; MUST bật `handover: true` để `devtools` luôn bị tắt; MUST NOT có `human` (không có `ask_user`). Capability MUST cố định theo phiên MCP và không lời gọi MCP nào đổi được.
- **FR-020**: `upload` trong phiên MCP MUST chỉ nhận tệp bằng bytes/base64 (`attachments`); MUST từ chối trường đường dẫn đĩa (`paths`) và MUST tuân thủ giới hạn schema của lớp (số tệp tối đa, tên/mime); tổng kích thước request bị chặn bởi hạn mức message của bridge/WS (16 MiB).
- **FR-021**: `tools/call` MUST gọi `Session.call` của lớp với tham số nguyên vẹn; kết quả MUST ánh xạ: văn bản kết quả của lớp → text content; dữ liệu có cấu trúc phù hợp → structured content (bất kỳ giá trị JSON nào); `ok: false` → kết quả lỗi tool (`isError: true`) giữ mã và thông điệp lỗi của lớp; mọi kết quả tool MUST có `resultType: "complete"` (giao thức 2026-07-28); tool không có trong `tools/list` → lỗi JSON-RPC `-32602`; lỗi giao thức (JSON-RPC) chỉ dùng cho lỗi cú pháp/phương thức không hỗ trợ/thiếu tham số cấu trúc. `tools/list` MUST trả kèm `ttlMs`/`cacheScope` (2026-07-28) và danh sách tool theo thứ tự tất định.
- **FR-022**: Khi tool `screenshot` thành công, kết quả MCP MUST chứa ảnh PNG dưới dạng image content (base64, không có tiền tố data URI) kèm văn bản mô tả/kích thước cần thiết; MUST NOT lặp lại toàn bộ base64 ảnh trong structured content hay text.
- **FR-023**: `notifications/cancelled` từ MCP client MUST chuyển thành hủy lời gọi (AbortSignal) cho lớp; nếu chưa gửi input thì dừng trước khi gửi; nếu đã gửi thì MUST không gửi lại và kết quả MUST phản ánh đúng thực tế (ba kết quả tách biệt như lớp).
- **FR-024**: Khi lời gọi đang chờ người dùng (thẻ duyệt hoặc modal khác của lớp), kết quả/trạng thái MUST phản ánh việc đang chờ và kết thúc đúng khi người dùng trả lời, MCP hủy, hoặc kết nối/phiên đóng; các tool khác trên cùng tab bị chặn theo luật modal của lớp.
- **FR-025**: Mỗi lời gọi MCP MUST được ghi vào audit của controller như mọi client khác (session id, tool, args đã che, ok, error, receipt, tabId, ms); MUST NOT có log riêng ghi token hay nội dung trang chưa che.
- **FR-026**: Các thao tác của MCP trên trang MUST dùng đúng **viền sáng hiện có** của agent (`PageBorder` acting/flash) theo cài đặt `pageBorder` để người dùng biết trang nào đang bị ứng dụng ngoài điều khiển; MUST NOT thêm con trỏ hay hiệu ứng riêng cho MCP (con trỏ chuyển động vẫn là của phiên agent).

#### E. Quyền, duyệt và chính sách

- **FR-027**: Phiên MCP MUST tuân thủ đúng chính sách ghi của người dùng như agent: chế độ mặc định của người dùng (Ask là mặc định; Auto khi người dùng đặt) và quy tắc site (Allow/Ask/Block); site Ask luôn hỏi trong cả hai chế độ; site Block bị chặn theo chính sách URL. MCP MUST NOT có lời gọi hay tham số nào thay đổi chế độ, quy tắc site, chính sách URL, capability hay handover. Chế độ quyền cho MCP MUST lấy từ cài đặt mặc định của người dùng trong Settings (không có chế độ riêng cho MCP, không theo hội thoại đang mở).
- **FR-028**: Ở chế độ Ask (hoặc site Ask), thao tác ghi được phân loại MUST hiện **thẻ duyệt trong side panel** dành cho MCP (không trộn vào hội thoại chat), gồm loại hành động, hành động, đích, site, mục đích và các lựa chọn như thẻ hiện có (Duyệt, Từ chối, và Cho phép trên site này khi được phép ghi nhớ); lời gọi MUST chờ tới khi có câu trả lời, bị MCP hủy, hoặc kết nối/phiên đóng; MUST NOT có giới hạn thời gian tự động từ chối khi thẻ đang chờ.
- **FR-029**: Thẻ duyệt MCP MUST hiện được kể cả khi side panel đang đóng: icon extension MUST hiện badge khi có ít nhất một thẻ đang chờ và tắt badge khi không còn; side panel MUST không tự mở (giữ nguyên nguyên tắc mở theo yêu cầu). Khi người dùng mở side panel, thẻ đang chờ MUST hiển thị và trả lời được.
- **FR-030**: Người dùng bấm Duyệt MUST gửi thao tác đúng như lớp sẽ gửi; bấm Từ chối MUST không gửi gì và trả kết quả thất bại rõ ràng cho MCP; lựa chọn "Cho phép trên site này" MUST cập nhật cùng store quy tắc site như thẻ của agent và chỉ có tác dụng khi lớp cho phép ghi nhớ.
- **FR-031**: Thanh toán, cấp quyền truy cập và hộp thoại `prompt` của trang MUST luôn là bước người dùng ở mọi chế độ: MUST NOT có thẻ Approve cho MCP và MUST NOT tự gửi; MCP MUST nhận lỗi "bước của người dùng" (`USER_STEP`) kèm lý do, đích, site như lớp.
- **FR-032**: Script trang (`script`, capability `eval`) MUST theo chính sách ghi: hỏi trong Ask hoặc site Ask, tự chạy trong Auto hoặc site Allow, không có nút "luôn cho phép" cho script; mọi thao tác upload cũng theo phân loại ghi hiện có. Việc che bí mật và ranh giới nội dung trang MUST giữ nguyên.

#### F. Cấu hình và giao diện

- **FR-033**: Settings MUST có mục **MCP** gồm: công tắc bật/tắt (mặc định tắt), cổng (mặc định cố định, đổi được), token (hiển thị/che, sao chép, tạo mới), nút Copy cấu hình MCP, trạng thái kết nối hiện tại, danh sách tab đang chia sẻ với nút bỏ chia sẻ. Cấu hình MCP MUST được lưu bền trong `chrome.storage.local` và giữ qua lần khởi động lại trình duyệt.
- **FR-034**: Cấu hình copy ra MUST là đoạn cấu hình MCP client hợp lệ cho stdio (lệnh `npx` chạy gói bridge, kèm cổng và token qua tham số/biến môi trường phù hợp), không chứa khoá API hay bí mật khác, và cập nhật ngay khi người dùng đổi cổng/token.
- **FR-035**: Side panel MUST có điều khiển chia sẻ/bỏ chia sẻ tab hiện tại cho MCP và hiển thị trạng thái chia sẻ; MUST có khu vực hiển thị thẻ duyệt MCP khi có thẻ đang chờ (kể cả khi không có hội thoại chat nào mở). Icon extension MUST dùng badge để báo thẻ đang chờ.
- **FR-036**: Mọi chuỗi giao diện mới MUST có đủ ở **bốn** catalogue ngôn ngữ (`en`, `zh_CN`, `zh_TW`, `vi`) và được kiểm tra bởi test catalogue hiện có; điều khiển MUST dùng component chung hiện có, hỗ trợ bàn phím/nhãn trợ năng như các màn hình khác. Tính năng MUST NOT thêm quyền Chrome hay cảnh báo cài đặt mới (kiểm bằng `pnpm autorun permission-warnings`).
- **FR-037**: Thông báo trạng thái/lỗi MCP MUST dùng ngôn ngữ người dùng, chỉ rõ việc cần làm (ví dụ bật bridge, sửa token, đổi cổng, mở side panel để duyệt) và MUST NOT làm lộ token.

#### G. Vòng đời và phục hồi

- **FR-038**: Khi MCP bật, extension MUST duy trì kết nối WebSocket (có keepalive) và tự kết nối lại sau khi mất kết nối hoặc service worker bị Chrome tắt; bridge MUST giữ phiên MCP stdio với client trong lúc extension kết nối lại. Trong lúc chưa có extension, lời gọi tool MUST nhận lỗi rõ ràng "extension chưa kết nối" sau tối đa một khoảng chờ ngắn có hạn (≤ 5 s, chỉ khi extension chưa từng kết nối) và MUST NOT được giữ lại để chạy sau khi hết hạn.
- **FR-039**: Khi service worker khởi động lại và extension kết nối lại, extension MUST tạo phiên layer mới; mọi ref, ảnh chụp, trạng thái tab, thẻ duyệt của phiên cũ MUST bị coi là không còn hợp lệ (lỗi có kiểu, không đoán); tab chia sẻ được xử lý theo FR-016; lời gọi đang chạy lúc mất kết nối MUST kết thúc bằng lỗi rõ ràng, không báo thành công giả.
- **FR-040**: Khi MCP client đóng stdin hoặc bridge nhận tín hiệu kết thúc, bridge MUST thoát gọn và đóng WebSocket; extension MUST phát hiện đóng kết nối, đóng phiên, rút thẻ và nhả tab. Khi người dùng tắt MCP, extension MUST dừng kết nối/thử lại, đóng phiên, nhả tab, rút thẻ và tắt badge; cấu hình (cổng/token) được giữ lại cho lần bật sau.
- **FR-041**: Mọi đường vào, hàng đợi, kích thước message, thời gian chờ và chu kỳ thử lại MUST có hạn mức; message vượt hạn mức MUST bị từ chối có lỗi, không treo hay làm sập bridge/extension. Trạng thái phiên MUST disposable đúng bất biến #9 của lớp.

#### H. Tài liệu, phân phối và kiểm thử

- **FR-042**: Tài liệu MUST mô tả tính năng và cách dùng: thêm trang `docs/features/mcp-bridge.md`; cập nhật `docs/browser-control/overview.md` (cầu nối MCP đã có), `docs/out-of-scope.md` (bỏ MCP khỏi ngoài phạm vi), `PRIVACY.md` (dữ liệu chỉ đi qua bridge cục bộ, không gửi ra ngoài), và các liên kết liên quan. `AGENTS.md` là tệp chỉ maintainer sửa: thay đổi câu "chưa có MCP" trong `AGENTS.md` MUST được ghi thành issue/ghi chú cho maintainer, không tự sửa trong PR.
- **FR-043**: Mã nguồn và kiểm thử của bridge MUST nằm trong thư mục `mcp-bridge/` của repo này (không có tệp nào bị `file-guard` chặn trong PR); `mcp-bridge/package.json` (tên gói `nexora-mcp`, `bin`, dependency `ws`) và `pnpm-workspace.yaml` MUST do maintainer thêm ở bước/issue riêng; root `package.json` chỉ thêm `ws` vào `devDependencies` cho dev/test (không vào `dependencies`). Bridge MUST được đóng gói npm để chạy bằng `npx nexora-mcp` với tên gói thống nhất giữa cấu hình copy ra, tài liệu và hướng dẫn phát hành.
- **FR-044**: Hệ thống MUST có kiểm thử đơn vị cho phần ánh xạ MCP ↔ layer (schema, kết quả, lỗi, hủy, xác thực, hạn mức), kiểm thử tích hợp Node (Vitest) chạy **bridge thật** trong tiến trình con với MCP client giả lập qua stdio và extension giả lập qua WebSocket, và một kịch bản kiểm thử trình duyệt chạy tay (autorun) kiểm tra phần extension trên tab thật với transport MCP giả lập; kiểm thử trình duyệt MUST không nằm trong CI theo quy ước repo, còn `pnpm prettier --check`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` MUST đạt.
- **FR-045**: Tính năng MUST NOT làm thay đổi hành vi hiện có của agent, bảng thử (test panel) hay các kênh nội bộ của extension; chính sách `sensitive` của test panel MUST giữ nguyên; các bất biến và quy tắc import của `AGENTS.md` MUST giữ nguyên (trừ việc mở thêm đúng cửa vào MCP được đặc tả ở đây).

### Key Entities

- **Cấu hình MCP (MCP settings)**: trạng thái bật/tắt, cổng, token, danh sách tab đã chia sẻ (phiên), lưu trong `chrome.storage.local`/bộ nhớ phiên; không chứa khoá API hay dữ liệu trang.
- **Phiên MCP**: một kết nối bridge đã xác thực ↔ một phiên layer; có id phiên, trạng thái (đang tắt/chờ/đã kết nối/lỗi/đóng), danh sách tab thuộc phiên, các lời gọi đang chạy và thẻ đang chờ.
- **Cầu nối (bridge)**: tiến trình Node stdio MCP ↔ WebSocket; có cổng, trạng thái xác thực, kết nối extension, giới hạn message và vòng đời gắn với MCP client.
- **Thẻ duyệt MCP**: lời nhắc duyệt ghi/người dùng dành cho phiên MCP, gồm id, loại, hành động, đích, site, mục đích, lựa chọn và câu trả lời; hiện trong side panel và báo bằng badge.
- **Định nghĩa tool MCP**: tên, mô tả, JSON Schema tham số, cờ chỉ-đọc, capability — sinh trực tiếp từ catalogue của layer.
- **Kết quả MCP**: nội dung text/structured/image, cờ lỗi tool, liên kết tới `Result` của lớp (receipt, page, pending, lỗi có kiểu).
- **Token MCP**: bí mật do extension sinh, dùng xác thực bridge; không rời khỏi extension trừ khi người dùng sao chép cấu hình.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Một người dùng mới bật MCP, sao chép cấu hình một lần và kết nối được MCP client tới extension trong **≤ 2 phút**, không phải tự điền cổng/token bằng tay ngoài việc dán cấu hình.
- **SC-002**: **100%** tool của layer có trong catalogue và capability của phiên xuất hiện trong `tools/list` với **đúng tên**, đúng mô tả và JSON Schema; không có tool thừa/thiếu so với `listTools()` của phiên.
- **SC-003**: Trong chế độ Ask/site Ask, **100%** thao tác ghi bị giữ lại cho tới khi người dùng duyệt (0 input gửi trước khi duyệt); **100%** thao tác ghi ở Auto/site Allow chạy không cần thẻ; **0%** thanh toán/cấp quyền/prompt dialog được MCP tự gửi.
- **SC-004**: **100%** kết nối có token sai hoặc Origin không phải extension bị từ chối trước khi bất kỳ lời gọi tool nào được chuyển tiếp; không có token nào xuất hiện trong log/audit/badge/UI công khai.
- **SC-005**: Khi đã có một MCP client kết nối, **100%** bridge thứ hai dùng cùng cổng không bind được và thoát với lỗi rõ, **100%** kết nối extension thứ hai tới bridge bị từ chối; phiên đầu tiên tiếp tục hoạt động bình thường.
- **SC-006**: Sau khi service worker bị tắt và khởi động lại, extension tự kết nối lại trong **≤ 60 giây** (khi Chrome cho phép chạy nền); **100%** ref cũ bị từ chối có kiểu; không lời gọi nào báo thành công giả.
- **SC-007**: Khi client ngắt, bridge thoát hoặc MCP bị tắt, **100%** tab của phiên được nhả trong **≤ 5 giây**, mọi thẻ đang chờ bị rút và không còn lời gọi nào được thực thi.
- **SC-008**: Mỗi lời gọi MCP được chuyển tiếp ngay không qua polling; độ trễ thêm của bridge trên máy cục bộ (p95) **< 50 ms** so với gọi lớp trực tiếp, với kết quả không bị cắt/lặp ảnh.
- **SC-009**: **0** quyền Chrome mới và **0** cảnh báo cài đặt mới (`pnpm autorun permission-warnings` đạt); **0** thay đổi hành vi test panel/agent hiện có (kiểm bằng test hiện có).
- **SC-010**: **100%** chuỗi giao diện MCP mới có đủ ở **bốn** ngôn ngữ (`en`, `zh_CN`, `zh_TW`, `vi`); test catalogue đạt; mọi kiểm thử đơn vị và `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đạt.
- **SC-011**: Kiểm thử tích hợp Node với bridge thật và kiểm thử trình duyệt (transport MCP giả lập trên tab thật) hoàn tất các ca chính (đọc trang, chia sẻ tab, thẻ duyệt Ask/Auto, hủy, từ chối kết nối thứ hai, khôi phục sau restart) mà không cần sửa tay; quickstart có cách kiểm tra tay với MCP client thật.

## Assumptions

- Người dùng cuối có Node.js 24 LTS và `npx` để MCP client spawn bridge; đây là yêu cầu của cách phân phối `npx` đã chốt.
- MCP client hỗ trợ transport `stdio` và giao thức MCP hiện hành `2026-07-28` hoặc bản legacy `2025-11-25`/`2025-06-18`; chỉ một phiên MCP tại một thời điểm.
- Bridge là tiến trình Node độc lập với extension, chạy theo vòng đời MCP client (không phải daemon thường trú); extension không lắng nghe cổng nào.
- Tên gói npm của bridge và cổng mặc định sẽ được chốt trong kế hoạch/contract; mặc định gợi ý `nexora-mcp`.
- Chế độ quyền cho MCP là chế độ mặc định của người dùng trong Settings (mặc định Ask) cộng quy tắc site; MCP không có chế độ riêng.
- Tab đã chia sẻ được giữ trong bộ nhớ phiên của extension; khởi động lại trình duyệt không khôi phục phiên/tab.
- Chỉ hỗ trợ Chrome và Edge như toàn bộ tiện ích; không hỗ trợ trình duyệt khác.
- Không có dữ liệu nào rời máy người dùng ngoài kết nối cục bộ giữa extension và bridge; bridge không gọi mạng ngoài.
- Các tệp chỉ maintainer sửa theo `file-guard`/`CONTRIBUTING.md` không bị PR thay đổi; nếu cần (ví dụ `AGENTS.md`, `entrypoints/`, manifest/quyền, `package.json` lồng nhau, `pnpm-workspace.yaml`), mở issue cho maintainer.
- MCP không thay thế agent trong side panel; người dùng vẫn dùng agent và MCP độc lập, không chia sẻ hội thoại.
