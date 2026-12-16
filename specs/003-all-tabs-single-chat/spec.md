# Feature Specification: Bỏ nhóm tab, một hội thoại dùng chung cho mọi tab

**Feature Branch**: `003-all-tabs-single-chat`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Yêu cầu người dùng: "Viết spec bỏ hoàn toàn chức năng group, cho phép Agent điều khiển mọi tab đang mở. Tab nào Agent đang điều khiển thì có viền cam ở trên tab để biết tab đó đang được điều khiển. Toolbar luôn bật và có lịch sử giống nhau giữa các tab, đóng toolbar thì mọi tab đều đóng."

## Clarifications

### Session 2026-12-16

- Q: "Toolbar" trong yêu cầu là gì? → A: **Side panel** (khung chat bên phải) hiện tại.
- Q: "Viền cam ở trên tab" hiển thị ở đâu? → A: Chrome không cho extension vẽ lên thanh tab nếu không dùng tab group (thứ đang muốn bỏ). Thay vào đó: **giữ viền cam trên trang** (page glow sẵn có) **cộng thêm một nút switch trong side panel** để chuyển đến tab đang bị điều khiển, kèm một **công tắc tự động switch** bật/tắt được.
- Q: "Đóng toolbar thì mọi tab đều đóng" nghĩa là gì? → A: Đóng panel ở một tab thì **đóng panel ở mọi tab**; **không đóng tab trình duyệt**. Hội thoại được giữ nguyên.
- Q: Phạm vi "mọi tab đang mở"? → A: **Mọi tab http/https, mọi cửa sổ**, **tôn trọng danh sách site bị chặn** (tab bị chặn không bị điều khiển).
- Q: "Lịch sử giống nhau giữa các tab"? → A: **Một hội thoại duy nhất cho cả trình duyệt**; **giữ lịch sử** (Recent tasks vẫn xem được các hội thoại đã qua).
- Q: Spec có nêu việc thay đổi ràng buộc cố định trong `AGENTS.md`? → A: **Có, ghi rõ và đề xuất sửa `AGENTS.md`.**

### Session 2026-12-16 (bổ sung)

- Q: Ngoài nút switch ở panel, có giữ viền cam (page glow) quanh trang đang bị Agent tác động không? → A: **Giữ viền cam + thêm nút switch.**
- Q: Công tắc "tự động switch" làm gì? → A: **Tự focus tab mà Agent đang thao tác** (trình duyệt chuyển sang tab đó, panel đi theo).
- Q: Đóng panel có kết thúc hội thoại/phiên không? → A: **Chỉ ẩn panel, giữ hội thoại** (mở lại là tiếp tục; tác vụ đang chạy vẫn tiếp tục).
- Q: Xử lý phần lịch sử nhiều hội thoại thế nào? → A: **Giữ lịch sử** (Recent tasks vẫn liệt kê được các hội thoại đã qua).
- Q: "Toolbar luôn bật" — panel có tự mở trên mọi tab không? → A: **Chỉ mở khi người dùng bấm icon**; "luôn bật" nghĩa là panel **luôn sẵn sàng** trên mọi tab, không phải tự bật.

### Session 2026-12-16 (tiếp)

- Q: Ngoài danh sách site bị chặn, có cơ chế loại một trang khỏi điều khiển? → A: **Có** — giữ nút "bỏ điều khiển trang này" ở mỗi dòng (tab vẫn mở, agent không đọc/không thao tác trên nó; bật lại được).
- Q: New chat khi chỉ còn một hội thoại? → A: **Đặt lại** — hội thoại cũ vào lịch sử, mở một hội thoại dùng chung mới.
- Q: Có ngưỡng/cảnh báo khi quá nhiều tab? → A: **Không ngưỡng**; danh sách chỉ cần cuộn và hiển thị đầy đủ.
- Q: Còn trình chọn `@` để thêm trang? → A: **Bỏ `@`** (mọi tab đã tự nằm trong phạm vi nên thừa).
- Q: "Một hội thoại dùng chung" với nhiều cửa sổ Chrome? → A: **Mỗi cửa sổ có panel riêng nhưng cùng một hội thoại.**
- Q: Công tắc tự động switch đặt ở đâu, có nhớ không? → A: **Trong panel, nhớ giữa các phiên** (lưu như một cài đặt).
- Q: Viền cam hiện ở đâu khi mọi tab đều trong phạm vi? → A: **Chỉ tab agent đang thao tác.**
- Q: Tự động switch (đang bật) khi agent thao tác ở một cửa sổ khác? → A: **Focus tab + cửa sổ, và tự mở side panel ở cửa sổ đó.**
- Q: Mở panel có đồng bộ như đóng không? → A: **Có** — cả **mở** lẫn **đóng** panel đều **đồng bộ trên mọi tab** (một panel dùng chung), không bật/tắt theo từng tab.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Agent điều khiển mọi tab, không còn nhóm tab (Priority: P1)

Người dùng mở panel trên bất kỳ tab nào và giao việc; agent đọc và thao tác được trên **mọi tab http/https đang mở ở mọi cửa sổ** mà không cần chia sẻ, kéo thả hay gộp nhóm. Tiện ích **không tạo và không quản lý tab group** nữa; việc người dùng tự nhóm hay bỏ nhóm tab trong Chrome không ảnh hưởng đến việc agent điều khiển.

**Why this priority**: Đây là thay đổi nền tảng của cả tính năng: nó bỏ mô hình "hội thoại = một nhóm tab" và thay bằng "agent thấy mọi tab". Mọi thứ khác (một hội thoại, panel chung, chỉ báo) dựng trên phạm vi mới này. Đây cũng là điều người dùng yêu cầu rõ nhất.

**Independent Test**: Mở vài tab http/https ở hai cửa sổ, mở panel trên một tab, yêu cầu agent đọc/điền ở một tab khác không hề "chia sẻ". Kiểm tra không có tab group nào do extension tạo (không `groupId` do extension đặt, không tên/màu "Nexora").

**Acceptance Scenarios**:

1. **Given** nhiều tab http/https đang mở ở nhiều cửa sổ, **When** người dùng giao việc cho agent mà không chia sẻ tab nào, **Then** agent đọc và thao tác được trên bất kỳ tab nào trong số đó.
2. **Given** tiện ích đang chạy, **When** quan sát thanh tab, **Then** không có tab group nào do extension tạo/đặt tên/đặt màu; kéo một tab ra khỏi hay vào một nhóm của người dùng không đổi phạm vi điều khiển.
3. **Given** một tab thuộc site trong danh sách chặn, **When** agent nhắm vào tab đó, **Then** hành động bị từ chối và tab không nằm trong phạm vi điều khiển.
4. **Given** agent mở một tab mới từ một trang, **When** tab đó xuất hiện, **Then** nó vào phạm vi điều khiển ngay, không cần thao tác chia sẻ.

---

### User Story 2 - Một hội thoại dùng chung, panel đồng nhất trên mọi tab (Priority: P1)

Người dùng mở panel ở bất kỳ tab nào và thấy **cùng một hội thoại, cùng lịch sử tin nhắn, cùng trạng thái chạy** — vì chỉ có một hội thoại duy nhất cho cả trình duyệt. Đóng panel ở một tab thì panel đóng ở **mọi tab**, nhưng hội thoại và công việc đang chạy vẫn tiếp tục; mở lại là tiếp tục ngay. Recent tasks vẫn xem được các hội thoại đã qua.

**Why this priority**: Cùng cấp thiết yếu với US1: "một hội thoại" là mặt còn lại của "mọi tab thuộc một phiên". Không có nó, việc bỏ group sẽ để lại nhiều hội thoại rời rạc và không đạt yêu cầu "lịch sử giống nhau giữa các tab".

**Independent Test**: Mở panel ở tab A, gửi một tin; mở panel ở tab B: thấy đúng tin đó và cùng trạng thái. Đóng panel ở tab B: panel ở tab A cũng đóng; mở lại ở bất kỳ tab nào: hội thoại còn nguyên và, nếu agent đang chạy, tiến trình vẫn tiếp diễn.

**Acceptance Scenarios**:

1. **Given** panel đang mở ở tab A với một hội thoại, **When** người dùng mở panel ở tab B, **Then** panel ở tab B hiển thị đúng hội thoại và lịch sử của tab A.
2. **Given** agent đang chạy, **When** người dùng đóng panel, **Then** panel đóng ở mọi tab nhưng tác vụ vẫn chạy; mở lại ở bất kỳ tab nào cho thấy tiến trình hiện tại.
3. **Given** có các hội thoại cũ, **When** người dùng mở Recent tasks, **Then** danh sách hội thoại đã qua vẫn hiện và mở/đổi tên/xoá/xuất được như hiện có.
4. **Given** một hội thoại đang chạy, **When** người dùng bắt đầu New chat, **Then** có xác nhận trước, và hội thoại cũ được đưa vào lịch sử, hội thoại mới là hội thoại dùng chung.

---

### User Story 3 - Biết agent đang ở tab nào: viền cam, nút switch, tự động switch (Priority: P1)

Trong lúc agent làm việc, người dùng thấy một **viền cam** quanh trang agent đang thao tác, và trong panel có **danh sách các trang đang trong phạm vi điều khiển** với một **nút switch** ở mỗi dòng để nhảy tới tab đó. Một **công tắc "tự động switch"** (mặc định bật) cho phép trình duyệt **tự chuyển sang tab mà agent đang thao tác**; tắt công tắc thì không đổi tab. Dòng của tab đang được thao tác được đánh dấu nổi bật.

**Why this priority**: Vì bỏ chỉ báo trên thanh tab (không khả thi nếu không dùng group), người dùng cần một cách rõ ràng để biết và tới được tab agent đang dùng. Đây là cách người dùng thay thế yêu cầu "viền cam ở trên tab".

**Independent Test**: Giao một việc khiến agent thao tác ở nhiều tab. Xác nhận: đúng tab đang thao tác có viền cam và được đánh dấu trong panel; nút switch đưa tab + cửa sổ lên trước; khi công tắc tự động bật, trình duyệt tự focus tab đó; khi tắt, trình duyệt không đổi tab.

**Acceptance Scenarios**:

1. **Given** agent đang thao tác trên tab X ở một cửa sổ khác, **When** công tắc tự động bật, **Then** trình duyệt chuyển sang tab X và cửa sổ của nó.
2. **Given** công tắc tự động tắt, **When** agent chuyển sang thao tác ở tab Y, **Then** tab đang xem của người dùng không đổi, nhưng dòng tab Y được đánh dấu trong panel.
3. **Given** nhiều trang đang trong phạm vi, **When** người dùng bấm nút switch ở một dòng, **Then** tab đó và cửa sổ của nó được đưa lên trước.
4. **Given** công tắc viền sáng trong Cài đặt đang bật, **When** agent thao tác trên một trang, **Then** viền cam hiện trên trang đó; tắt công tắc thì viền không hiện, hành vi agent không đổi.

---

### User Story 4 - Dọn sạch các cơ chế chỉ tồn tại vì nhóm tab (Priority: P2)

Các luồng và thông báo chỉ có nghĩa khi mỗi hội thoại sở hữu một nhóm tab được bỏ đi: không còn "một hội thoại khác đang làm việc trong tab này", không bật/tắt panel theo từng tab, không "bỏ nhóm khi kết thúc hội thoại", không "tab rời nhóm khi bỏ chia sẻ". Quyền `tabGroups` không còn được dùng.

**Why this priority**: Đây là hệ quả của US1–US3. Làm sạch để không giữ lại nhánh chết, thông báo thừa và một quyền không cần thiết. Xếp P2 vì nó là hệ quả, không phải giá trị người dùng mới.

**Independent Test**: Kiểm tra không còn nhánh xử lý `ownerRunning`/`tabGroups`/ungroup; quyền `tabGroups` không còn trong manifest; các check và test liên quan group đã được cập nhật/bỏ và vẫn xanh.

**Acceptance Scenarios**:

1. **Given** panel đang mở ở một tab, **When** người dùng gửi tin, **Then** không bao giờ gặp lỗi "hội thoại khác đang làm việc trong tab này".
2. **Given** tiện ích đã cài, **When** xem quyền, **Then** không còn `tabGroups`; không sinh cảnh báo cài đặt mới so với bản trước.
3. **Given** một hội thoại kết thúc/xoá, **When** thực hiện, **Then** không có thao tác bỏ nhóm tab nào được gọi.

---

### Edge Cases

- **Trang không điều khiển được**: `chrome://`, trang của chính extension (options, welcome, permission), trang của panel, DevTools, trình xem PDF, new tab page — bị loại khỏi phạm vi; khi một yêu cầu nhắm vào chúng, nêu rõ lý do thay vì đoán.
- **Site bị chặn**: bỏ khỏi phạm vi; agent nhắm vào tab đó bị từ chối. Nếu người dùng chặn thêm site giữa chừng, tab đó rời phạm vi ngay (giữ hành vi hiện có).
- **Nhiều cửa sổ**: mỗi cửa sổ có panel riêng nhưng mọi panel hiển thị cùng một hội thoại; agent có thể thao tác ở bất kỳ cửa sổ nào; tự động switch phải focus đúng cửa sổ chứa tab.
- **Rất nhiều tab**: **không có ngưỡng**; danh sách trang phải cuộn được, hiển thị đầy đủ mọi tab trong phạm vi và không làm treo panel.
- **Khởi động lại trình duyệt / worker**: không còn nhóm để khôi phục; hội thoại và run được khôi phục như hiện có; panel lại sẵn sàng trên mọi tab.
- **Tab agent tự mở**: vào phạm vi ngay; nếu mở như tab nền và người dùng đang ở nơi khác, tab trước đó của người dùng được đưa lại lên trên (giữ hành vi hiện có), trừ khi tự động switch đang bật.
- **Đóng panel khi agent đang chạy**: panel đóng ở mọi tab, run và thông báo (notifications) vẫn hoạt động; mở lại thấy tiến trình.
- **Tab bị đóng giữa chừng**: run ghi nhận tab đã biến mất như hiện có.
- **Chế độ quyền không đổi**: submit/pay/delete vẫn hỏi theo chế độ; "một thao tác ghi đã phát" vẫn không gửi lại.
- **Bất biến của lớp**: các bất biến `src/browser-control/` (một danh tính, refs fail closed, ba kết quả, degrade loudly…) không đổi; bỏ group là thay đổi lớp extension/agent, không phải lớp điều khiển.
- **Ngôn ngữ giao diện**: mọi chuỗi mới (nút switch, công tắc tự động switch, nhãn danh sách trang) phải có ở cả ba catalogue (`en`, `zh_CN`, `zh_TW`).

## Requirements *(mandatory)*

### Functional Requirements

**A. Bỏ nhóm tab và mở rộng phạm vi điều khiển (US1)**

- **FR-001**: Tiện ích MUST bỏ hoàn toàn việc dùng Chrome tab group: MUST NOT tạo, đặt tên, đặt màu, di chuyển hay gọi các API tạo/thay đổi nhóm tab, và MUST NOT dùng `groupId` để quyết định một tab thuộc hội thoại nào.
- **FR-002**: Agent MUST điều khiển mọi tab **http/https đang mở ở mọi cửa sổ**, không cần bất kỳ hành động chia sẻ/gộp/di chuyển nào.
- **FR-003**: Tab thuộc site trong danh sách chặn MUST bị loại khỏi phạm vi; hành động của agent nhắm vào nó MUST bị từ chối (giữ cơ chế chặn hiện có, áp cho mọi session đang mở).
- **FR-004**: Tab không điều khiển được (`chrome://`, trang của chính extension, trang của panel, DevTools, PDF viewer, new tab page và tương tự) MUST bị loại khỏi phạm vi; khi có yêu cầu nhắm vào chúng, hệ thống MUST nêu rõ lý do.
- **FR-005**: Tab do agent mở MUST vào phạm vi điều khiển ngay mà không cần thao tác chia sẻ.

**B. Một hội thoại dùng chung (US2)**

- **FR-006**: MUST chỉ có **một hội thoại "đang sống" cho cả trình duyệt**; panel ở mọi tab MUST hiển thị cùng hội thoại, cùng lịch sử tin nhắn và cùng trạng thái chạy.
- **FR-007**: MUST bỏ khái niệm hội thoại theo tab và theo nhóm ("một tab thuộc một hội thoại", "tab đang ở nhóm của hội thoại nào").
- **FR-008**: Recent tasks/History MUST vẫn liệt kê các hội thoại đã qua và cho mở/đổi tên/xoá/xuất như hiện có (**giữ lịch sử**).
- **FR-009**: New chat MUST **đặt lại**: hội thoại dùng chung hiện tại MUST vào lịch sử (xem/đổi tên/xoá/xuất được như hội thoại cũ) và một hội thoại dùng chung mới MUST bắt đầu; khi đang chạy MUST hỏi xác nhận trước.
- **FR-010**: Một thao tác gửi từ panel ở tab bất kỳ MUST áp cho hội thoại dùng chung, không phụ thuộc tab mà panel đang đứng.

**C. Panel luôn sẵn sàng, đóng/mở toàn cục (US2)**

- **FR-011**: Panel MUST là **một panel dùng chung** cho mọi tab, **luôn sẵn sàng** trên mọi tab http/https mà không cần bật theo từng tab, và MUST **không tự mở** — mở khi người dùng bấm icon extension (hoặc phím tắt mở panel).
- **FR-012**: **Mở và đóng panel MUST được đồng bộ trên mọi tab**: mở ở một tab thì panel hiện/sẵn sàng hiện trên mọi tab (trong giới hạn của Chrome, xem Ghi chú kỹ thuật); đóng ở một tab thì panel đóng ở **mọi tab** (và **mọi cửa sổ**). Đóng panel MUST NOT kết thúc hội thoại: **hội thoại và phiên làm việc MUST tiếp tục** (agent đang chạy vẫn chạy), và MUST mở lại được để tiếp tục.
- **FR-013**: Panel MUST hiển thị danh sách các trang đang trong phạm vi điều khiển (favicon hoặc icon thay thế, tiêu đề, tên miền) và MUST cập nhật khi tab được mở/đóng/điều hướng.
- **FR-014**: Mỗi cửa sổ Chrome MUST có panel riêng của nó, nhưng mọi panel MUST hiển thị cùng một hội thoại dùng chung.

**D. Chỉ báo và điều hướng tới tab đang bị điều khiển (US3)**

- **FR-015**: Viền cam (page glow hiện có) MUST hiện **chỉ trên tab mà agent đang thao tác** (không hiện trên mọi tab trong phạm vi), theo công tắc trong Cài đặt (giữ hành vi và màu cam hiện có).
- **FR-016**: Mỗi dòng trang trong danh sách MUST có nút **switch** để đưa tab đó và cửa sổ của nó lên trước.
- **FR-017**: MUST có **công tắc "tự động switch"** bật/tắt được, **nằm trong panel** và **được nhớ giữa các phiên** (lưu như một cài đặt), mặc định BẬT; khi BẬT và agent thao tác ở một tab, trình duyệt MUST focus tab đó và cửa sổ của nó **và MUST mở/đưa side panel ở cửa sổ đó lên**; khi TẮT, trình duyệt MUST NOT đổi tab đang xem của người dùng.
- **FR-018**: Dòng của tab mà agent đang thao tác MUST được đánh dấu nổi bật trong panel, và dấu này MUST theo agent khi nó chuyển tab.

**E. Dọn cơ chế cũ chỉ tồn tại vì nhóm (US4)**

- **FR-019**: MUST bỏ các luồng/thông báo chỉ có nghĩa khi có nhóm: lỗi "hội thoại khác đang làm việc trong tab này", bật/tắt panel theo từng tab, bỏ nhóm khi kết thúc/xoá hội thoại, và "tab rời nhóm khi bỏ chia sẻ".
- **FR-020**: MUST bỏ quyền `tabGroups` khỏi danh sách quyền (không còn được dùng) và cập nhật mọi nơi khai báo/nhắc tới nó (manifest, cấu hình build, các check, tài liệu).
- **FR-021**: Các bất biến của lớp `src/browser-control/` và ranh giới agent trong `AGENTS.md` MUST giữ nguyên; thay đổi chỉ ở lớp extension/agent (phạm vi tab và UI).

**F. Ràng buộc chung**

- **FR-022**: Mọi chuỗi mới MUST có ở cả ba catalogue (`en`, `zh_CN`, `zh_TW`); test catalogue hiện có MUST đạt.
- **FR-023**: Feature MUST tuân `AGENTS.md`/`CONTRIBUTING.md`: một thay đổi mỗi nhánh/PR, dùng `pnpm`, không thêm dependency, `import type` cho import chỉ kiểu.
- **FR-024**: Vì feature thay đổi các **ràng buộc cố định** của `AGENTS.md`, spec MUST nêu rõ các thay đổi đó và đề xuất chỉnh `AGENTS.md` (xem mục "Đề xuất cập nhật `AGENTS.md`").

**G. Bổ sung theo phiên làm rõ**

- **FR-025**: Mỗi dòng trang MUST có nút **"bỏ điều khiển trang này"**: tab vẫn mở nhưng MUST bị loại khỏi phạm vi (agent không đọc, không thao tác trên nó), và MUST bật lại được.
- **FR-026**: MUST bỏ trình chọn `@` để thêm trang, vì mọi tab http/https đã tự thuộc phạm vi điều khiển.
- **FR-027**: MUST NOT áp một ngưỡng hay giới hạn cứng lên số tab trong phạm vi; danh sách trang MUST hiển thị đầy đủ và cuộn được.

### Key Entities *(bao gồm nếu tính năng liên quan dữ liệu)*

- **Hội thoại dùng chung (Shared Conversation)**: hội thoại duy nhất đang sống cho cả trình duyệt; giữ tiêu đề, mode, model/effort, trạng thái run, lịch sử tin nhắn. Không còn gắn với một tab hay một nhóm.
- **Phạm vi điều khiển (Control Scope)**: tập tab http/https đang mở (mọi cửa sổ) trừ site bị chặn và trang không điều khiển được; được suy ra từ danh sách tab của trình duyệt, không lưu theo nhóm.
- **Trang đang bị thao tác (Acting Tab)**: tab mà agent đang thao tác ngay lúc này; nguồn cho viền cam, cho dấu nổi bật trong panel, và cho tự động switch.
- **Danh sách trang trong panel (ControlledPages)**: danh sách các tab trong phạm vi; mỗi dòng có favicon, tiêu đề, tên miền, nút **switch** và nút **bỏ điều khiển**; dòng đang bị thao tác nổi bật.
- **Trang bị bỏ điều khiển (Page opt-out)**: một tab người dùng chủ động loại khỏi phạm vi (khác site bị chặn); tab vẫn mở nhưng agent không đọc/không thao tác; bật lại được.
- **Công tắc tự động switch (Auto-switch)**: trạng thái bật/tắt (mặc định bật) quyết định trình duyệt có tự focus tab đang bị thao tác hay không; nằm trong panel và được nhớ giữa các phiên.
- **Lịch sử (History/Recent tasks)**: danh sách các hội thoại đã qua; giữ nguyên khả năng xem/quản lý.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Bản build **không tạo** bất kỳ tab group nào và không còn tham chiếu `tabGroups`; check `permission-warnings` (so với bản trước) đạt — 0 cảnh báo cài đặt mới.
- **SC-002**: 100% tab http/https đang mở ở mọi cửa sổ (trừ tab bị chặn và trang không điều khiển được) nằm trong phạm vi điều khiển mà **không cần** thao tác chia sẻ/gộp nào.
- **SC-003**: Panel ở mọi tab hiển thị **cùng một** hội thoại; **mở ở một tab thì panel hiện ở mọi tab, và đóng ở một tab làm tất cả panel đóng**, trong khi hội thoại và run vẫn tiếp tục; mở lại tiếp tục đúng chỗ.
- **SC-004**: Với mỗi thao tác của agent trên một tab, tab đó có viền cam (khi công tắc bật) và được đánh dấu trong panel; khi tự động switch bật, đúng tab/cửa sổ đó được focus.
- **SC-005**: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; các check/scenario liên quan nhóm đã được cập nhật hoặc bỏ và vẫn xanh (`pnpm autorun` cho các check bị ảnh hưởng).
- **SC-006**: Mọi chuỗi mới có mặt ở cả ba catalogue ngôn ngữ; test catalogue hiện có đạt; không còn chuỗi nào mô tả nhóm tab lộ ra cho người dùng.
- **SC-007**: Nút "bỏ điều khiển trang này" loại đúng tab khỏi phạm vi và bật lại được; không còn lối thêm trang bằng `@`; công tắc tự động switch giữ đúng trạng thái qua lần mở panel sau.

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

Đây là bản đồ tác động để lập `plan.md`/`tasks.md`; không phải yêu cầu hành vi.

- **Lớp extension**: `src/extension/bindings.ts` (`TabScope` hiện giữ map tab→hội thoại và map nhóm→`groupId`; cần thay bằng phạm vi suy ra từ danh sách tab, không nhóm); `src/extension/run-manager.ts` (các nhánh `ownerRunning`, `#takeUp`, `new-chat`/`detach`, `share-tab`/`unshare-tab`, `open` từ Recent tasks, `release`, `status` đặt tên/màu nhóm); `src/extension/panel.ts` (mở/đóng panel theo tab → toàn cục); `src/extension/agent-session.ts` (`reveal`/`onTabJoined` gắn với nhóm); `src/extension/border.ts` (viền cam theo "tab đang bị thao tác" thay vì "mọi tab của hội thoại").
- **Giao thức/UI**: `src/ui/protocol.ts` (`ScopeTab`, lệnh `share-tab`/`unshare-tab`, sự kiện `tabs`/`bound`); `src/side-panel/App.tsx`, `src/side-panel/ControlledPages.tsx` (danh sách trang, nút switch, nút **bỏ điều khiển**, công tắc tự động switch), `src/side-panel/TabBar.tsx` (**bỏ** trình chọn `@`); `src/side-panel/state.ts`. Panel theo **từng cửa sổ**, cùng một hội thoại.
- **Lưu trữ**: `src/store/types.ts` (`Conversation.tabs`), `RunRecord.tabs` — cập nhật ý nghĩa ("tab lúc chạy" thay vì "tab của nhóm"); không có nhóm trong `storage.session`.
- **Quyền/Manifest**: `src/ui/manifest-permissions.ts` (bỏ `tabGroups`), `wxt.config.ts` nếu có nhắc tới.
- **Checks/Scenarios** (cập nhật hoặc bỏ): `src/background/checks/panel-tabs.ts`, `panel-history.ts`, `panel-move-tab.ts`, `optional-permissions.ts`, `upgrade.ts`; `src/background/scenarios/set-i.ts` (`I-outside-group`); `src/ui/__tests__/manifest-permissions.test.ts` (danh sách `FOUR`).
- **Chuỗi/tài liệu**: `src/ui/locales/{en,zh_CN,zh_TW}.json` (các khoá `tabs.*`, `scope.*`); `docs/features/agent-and-side-panel.md`, `docs/features/working-indicator.md`; `README.md`/`docs/` nếu mô tả nhóm tab.

## Đề xuất cập nhật `AGENTS.md` *(đã chốt là có)*

Các ràng buộc cố định và mô tả sau đây cần chỉnh vì feature này thay đổi chúng:

- **"a side panel per tab"** → **một side panel dùng chung cho mọi tab**, luôn sẵn sàng, đóng/mở toàn cục.
- **Tab group là một phần của bản phát hành đầu** → bỏ; tiện ích **không dùng tab group**; bỏ quyền `tabGroups` khỏi danh sách optional.
- **"One agent loop per conversation"** giữ, nhưng làm rõ: **chỉ một hội thoại đang sống cho cả trình duyệt**, mọi tab dùng chung.
- Phần **Structure** và **Scope** nhắc "side panel per tab" và "tab group" cần cập nhật; **Toolchain** không đổi.
- Ghi chú về **test panel**: giữ nguyên, vì đây là thay đổi ở extension/phạm vi tab, không đổi lớp `src/browser-control/`.
- Cập nhật tài liệu liên quan: `docs/features/agent-and-side-panel.md`, `docs/features/working-indicator.md`.

## Assumptions

- **"Giữ lịch sử"** được hiểu là: chỉ có **một hội thoại đang sống**, nhưng Recent tasks vẫn **liệt kê và quản lý** được các hội thoại đã qua (xem/đổi tên/xoá/xuất). New chat đặt lại sẽ **đẩy hội thoại đang sống vào lịch sử**, nên lịch sử tích lũy theo thời gian.
- **Công tắc tự động switch mặc định BẬT**; khi bật, focus **tab + cửa sổ** và **mở panel ở cửa sổ đó** (trong giới hạn cử chỉ người dùng của Chrome, xem Ghi chú kỹ thuật); nằm trong panel và **được nhớ giữa các phiên**; người dùng có thể tắt.
- **Bỏ điều khiển trang** là lựa chọn chủ động của người dùng, khác với site bị chặn; tab vẫn mở và **bật lại được**.
- **Không có ngưỡng** số tab: kiểm thử phải xác nhận danh sách cuộn được và hiển thị đầy đủ khi nhiều tab.
- **"Toolbar luôn bật"** nghĩa là panel **luôn sẵn sàng** trên mọi tab, **không tự mở**; mở khi bấm icon/phím tắt.
- **Viền cam** giữ là **chỉ báo trên trang** (page glow hiện có) và **chỉ ở tab đang thao tác**, không phải dải màu trên thanh tab (không khả thi nếu không dùng group).
- Các tính năng "ngoài bản phát hành đầu tiên" trong `AGENTS.md` (skills, site notes, bộ nhớ lưu, MCP, in-page Stop pill, PDF/Office parsing, text tool-call parser, scheduled tasks) vẫn **ngoài phạm vi**; feature này không thêm chúng.
- Feature **không** thay đổi chế độ quyền hay cách xác định hành động ghi/thanh toán/xoá; chỉ đổi phạm vi tab và UI.

### Ghi chú kỹ thuật / rủi ro *(chốt khi lập plan)*

- Không còn câu hỏi mở; mọi điểm đã được chốt trong các phiên làm rõ ở trên.
- **Ràng buộc cử chỉ người dùng**: `chrome.sidePanel.open()` chỉ được gọi trong cử chỉ người dùng, nên phần "tự mở side panel" của FR-017 (khi agent **tự** thao tác) có thể không luôn thực hiện được. Khi lập plan cần chọn cách xử lý: ưu tiên **focus tab + cửa sổ** và **đưa panel lên** khi khả thi (ví dụ cửa sổ đó đã có panel), kèm **thông báo/điểm nhấn** thay thế; và **degrade loudly** (nói rõ giới hạn) thay vì im lặng.
- Nếu Chrome chặn mở panel ngoài cử chỉ, đó **không** phải lỗi cứng: việc focus tab/cửa sổ vẫn MUST xảy ra.
- **Đồng bộ mở/đóng qua cửa sổ**: side panel của Chrome **thuộc từng cửa sổ**. Trong một cửa sổ, một panel dùng chung nên mở/đóng đồng bộ giữa mọi tab. **Đóng** áp được toàn cục (mọi cửa sổ). Nhưng **mở** cần cử chỉ người dùng nên không thể tự mở đồng thời ở mọi cửa sổ; ở cửa sổ không có cử chỉ, panel chỉ **sẵn sàng** hiện ngay khi người dùng tới. Cần degrade loudly cho giới hạn này.
- **Bỏ điều khiển trang**: chốt phạm vi ghi nhớ khi lập plan (tối thiểu trong phiên hiện tại).
