# Feature Specification: Nhắm mục tiêu bằng selector và bằng điểm (point/vision)

**Feature Branch**: `008-selector-point-targets`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Trong phiên làm rõ, người dùng chốt spec 008 gồm **cả selector target và point/vision target**.

**Phụ thuộc**: độc lập về kỹ thuật, nhưng hợp lý khi làm sau `specs/004` và `specs/007`.

## Clarifications

### Session 2026-12-17

- Q: Selector target có xuyên shadow DOM không? → A: Không. Phân giải bằng `document.querySelectorAll` trên tài liệu của khung đích; shadow root (kể cả mở) không tới được → lỗi có kiểu.
- Q: Toạ độ point lấy theo mốc nào? → A: Theo ảnh chụp gần nhất của tab (CSS pixel của ảnh, kèm origin và scale); cần một lần chụp trước đó trong cùng tab, nếu chưa có → lỗi có kiểu.
- Q: Selector và point được bật cho phiên agent thế nào? → A: `selector` luôn bật cho phiên agent; `vision` chỉ khi model có thị giác, nên point chỉ hiện cho model vision (như `screenshot`).

## Bối cảnh

Catalogue đã định nghĩa sẵn `SelectorTargetSchema` (capability `selector`) và `PointTargetSchema` (capability `vision`), nhưng cả hai bị **chặn**: `src/browser-control/core/interaction/resolve.ts:134-139` ném `CAPABILITY_DISABLED`, và `AGENTS.md` chốt "Elements are never found through Puppeteer. No selectors…". Kết quả: khi ref/role không dùng được (app canvas, phần tử sinh động không có ref ổn định), agent bế tắc. Spec này mở hai cách nhắm mục tiêu này **có kiểm soát**, nêu tên cơ chế trong biên nhận, và giảm thiểu việc phá bất biến #1 (một danh tính).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Selector làm phương án dự phòng (Priority: P1)

Node agent cần không có ref ổn định và không khớp role/name (`find` báo không khớp). Agent dùng một **selector** để nhắm tới nó; lớp phân giải selector qua DOM, chỉ chấp nhận khi khớp **đúng một** node, tái kiểm tra trước khi gửi, và ghi rõ trong biên nhận là đã dùng selector.

**Why this priority**: Selector là fallback rẻ, an toàn hơn point, và vẫn giữ được "đúng một nút".

**Independent Test**: Fixture có một nút không có role/name phân biệt nhưng có `id`; cho agent nhắm bằng selector; xác nhận hành động đúng node và biên nhận ghi rõ cơ chế selector.

**Acceptance Scenarios**:

1. **Given** một selector khớp đúng một node, **When** agent dùng nó làm target, **Then** hành động tác động đúng node đó và biên nhận ghi rõ selector.
2. **Given** selector khớp >1 node, **When** dùng làm target, **Then** bị từ chối với lỗi có kiểu (không đoán).
3. **Given** selector khớp 0 node, **When** dùng làm target, **Then** bị từ chối với lỗi có kiểu.

---

### User Story 2 - Point/vision cho app canvas (Priority: P1)

App vẽ nội dung lên canvas (ví dụ một bảng tính kiểu canvas), không có node DOM cho ô cần thao tác. Với model có khả năng thị giác, agent dùng ảnh chụp có nhãn, chọn một **điểm** để nhắm, và thực hiện thao tác. Cơ chế được nêu rõ trong biên nhận; phần tử dưới điểm được phân loại như bình thường.

**Why this priority**: Đây là lý do chính (app đặc thù) khiến cần point; ngang P1.

**Independent Test**: Fixture canvas có một vùng bấm được nhưng không có DOM node; cho model vision dùng point target bấm; xác nhận hành động xảy ra và biên nhận ghi rõ point.

**Acceptance Scenarios**:

1. **Given** model có vision, **When** agent dùng point target, **Then** thao tác gửi tới toạ độ đã chọn và biên nhận ghi rõ cơ chế point.
2. **Given** model KHÔNG có vision, **When** xem danh sách tool, **Then** point/vision không được cung cấp.
3. **Given** điểm nằm trên một phần tử có phân loại hệ trọng (submit/pay/delete), **When** thao tác, **Then** việc xác nhận theo category vẫn áp dụng như với ref.

---

### User Story 3 - Không thay thế ngầm, ghi rõ trong biên nhận (Priority: P1)

Dù dùng cách nào, biên nhận phải nói rõ target đã được nhắm bằng **cơ chế nào** (ref, role/name, selector, point) và nếu có thay thế thì theo quy tắc đã định trước (bất biến #4).

**Why this priority**: Là điều kiện để bất biến #4 và #1 không bị phá một cách âm thầm.

**Independent Test**: Chạy ba loại target trên cùng một fixture; xác nhận biên nhận phân biệt rõ cơ chế.

**Acceptance Scenarios**:

1. **Given** một hành động bằng selector, **When** xem biên nhận, **Then** cơ chế ghi là selector.
2. **Given** một hành động bằng point, **When** xem biên nhận, **Then** cơ chế ghi là point.

---

### Edge Cases

- Selector hợp lệ về cú pháp nhưng nằm trong shadow root (kể cả mở) hoặc khung con không tới được: nêu rõ không tới được (lỗi có kiểu); không xuyên shadow.
- Selector dài/không ổn định: vẫn chạy nhưng tái kiểm tra trước khi gửi; nếu node đổi thì lỗi có kiểu.
- Point khi tab chưa có ảnh chụp nào trong phiên: từ chối với lỗi có kiểu (không đoán toạ độ).
- Điểm ngoài khung nhìn: nêu rõ; không tự cuộn mù.
- Điểm trên vùng không có phần tử DOM: nêu rõ không xác định được phần tử, vẫn có thể gửi (thao tác ở tầng toạ độ) và ghi rõ trong biên nhận.
- Pixel ratio khác 1 (Retina): toạ độ phải quy đổi đúng; kiểm thử với scale.
- Vision không bật hoặc model không phải vision: point target không xuất hiện.
- Selector khớp node nhưng node không tương tác được: lỗi actionability như với ref.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Lớp MUST cho phép dùng **selector** làm target, phân giải qua DOM (CDP) bằng `document.querySelectorAll` trên tài liệu của khung đích, KHÔNG qua Puppeteer và KHÔNG xuyên shadow root (kể cả shadow root mở).
- **FR-002**: Một selector MUST chỉ được chấp nhận khi khớp **đúng một** node; khớp 0 hoặc >1 MUST trả lỗi có kiểu (không đoán).
- **FR-003**: Selector target MUST được **tái kiểm tra** ngay trước khi gửi, tương tự ref (cùng tinh thần "retries before dispatch" và "fail closed").
- **FR-004**: Lớp MUST cho phép **point target** khi model có khả năng thị giác; nó MUST NOT được cung cấp cho model không có vision (giống cách `screenshot` bị ẩn).
- **FR-005**: Phần tử dưới một điểm MUST được phân loại (submit/pay/delete/…) và việc xác nhận theo category MUST áp dụng như với ref.
- **FR-006**: Biên nhận MUST nêu rõ cơ chế target (ref/role/selector/point) cho mọi hành động; không thay thế ngầm (bất biến #4).
- **FR-007**: Capability `selector` và `vision` MUST được bật cho phiên agent; việc bật MUST NOT tự thay đổi target mặc định (ref vẫn ưu tiên).
- **FR-008**: Toạ độ point MUST lấy theo **ảnh chụp gần nhất của tab** (CSS pixel của ảnh, kèm `origin` và `scale`), rồi quy đổi qua origin/scroll và device pixel ratio để trúng đích, kể cả trên màn hình scale (như Retina). Khi tab chưa có ảnh chụp nào trong phiên, point MUST bị từ chối với lỗi có kiểu.
- **FR-009**: Mọi lỗi không phân giải được MUST là lỗi có kiểu; MUST NOT rơi về một cơ chế khác mà không nêu tên (bất biến #2, #4).
- **FR-010**: Spec này MUST NOT thêm quyền Chrome mới.
- **FR-011**: Ràng buộc `AGENTS.md` về "không selectors" MUST được sửa **có kiểm soát**, nêu rõ: selector được phép qua DOM/CDP (không qua Puppeteer); point được phép cho model vision; bất biến #1 vẫn phải được tôn trọng qua tên cơ chế trong biên nhận + tái kiểm tra.

### Key Entities

- **Selector Target**: nhắm một node bằng selector CSS; chỉ khi khớp duy nhất.
- **Point Target**: nhắm bằng toạ độ (chỉ model vision); phần tử dưới điểm được phân loại.
- **Cơ chế target (Mechanism)**: nhãn trong biên nhận cho biết cách nhắm (ref/role/selector/point).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Selector khớp duy nhất thì thao tác đúng node 100% trong bộ kịch bản; khớp 0/>1 luôn bị từ chối.
- **SC-002**: Point target không bao giờ được cung cấp cho model không có vision.
- **SC-003**: 100% biên nhận nêu đúng cơ chế target đã dùng.
- **SC-004**: Trên fixture ở scale 2, thao tác bằng point vẫn trúng đích.
- **SC-005**: `pnpm autorun permission-warnings` cho 0 cảnh báo cài đặt mới; `pnpm lint`/`type-check`/`test`/`build` đều đạt.
- **SC-006**: `AGENTS.md` đã được sửa có kiểm soát theo FR-011.

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

- **Core/interaction**: `resolve.ts` (bỏ chặn selector/point; phân giải selector qua `DOM.querySelectorAll`, khớp duy nhất, không xuyên shadow; tái kiểm tra trước khi gửi), `actionability.ts` (dùng chung cho selector), `pointer.ts` (điểm + quy đổi DPR/scale + `dispatchPointClick`), `geometry.ts` (`DOM.getNodeForLocation` để phân loại phần tử dưới điểm), `classify.ts`/`gate.ts` (phân loại phần tử dưới điểm).
- **Protocol**: `schemas.ts` (selector/point đã có), giữ target ref ưu tiên.
- **Controller**: `#allowed` cho phép `selector`/`vision`.
- **Tools**: `screenshot` labels hỗ trợ point; `toolsForRun` ẩn point khi không có vision.
- **Docs**: `docs/browser-control/guarantees.md` (làm rõ #1/#4 với target mở rộng), `AGENTS.md`.

## Đề xuất cập nhật `AGENTS.md` *(sửa có kiểm soát)*

- Sửa câu **"Elements are never found through Puppeteer. No selectors, `ElementHandle` clicks or selector-based `evaluate`."** → giữ ý "không qua Puppeteer"; bổ sung: **selector target được phép, phân giải qua DOM/CDP, chỉ khi khớp duy nhất và tái kiểm tra trước khi gửi**.
- Bổ sung: **point/vision target được phép cho model có thị giác**; phần tử dưới điểm được phân loại; biên nhận ghi rõ cơ chế.
- Làm rõ **bất biến #1** trong bối cảnh mở rộng: "một danh tính" được giữ bằng *nêu tên cơ chế trong biên nhận* và *tái kiểm tra*, không bằng cách cấm mọi cách nhắm khác ref.

## Assumptions

- Mặc định vẫn ưu tiên ref; selector và point là phương án được chọn **theo quy tắc trước khi gửi**, không phải thay thế ngầm sau khi đã gửi.
- Selector chỉ phân giải trong tài liệu của khung đích, không xuyên shadow root; selector không hợp lệ hoặc không khớp duy nhất là lỗi có kiểu.
- Toạ độ point tính theo ảnh chụp gần nhất của tab (kèm origin/scale); cần một lần chụp trước đó trong cùng tab, nếu không thì bị từ chối.
- `selector` luôn bật cho phiên agent; point chỉ hiện khi model có thị giác (`vision`), giống `screenshot`.
- Point target không tự thêm một lần xác nhận riêng; nó kế thừa phân loại của hành động (ví dụ bấm vào nút delete vẫn hỏi như với ref). Đây là điểm cần xác nhận lại ở plan nếu thấy chưa đủ.
- Chỉ model có vision mới thấy point target (giống `screenshot`).
- Ngôn ngữ spec: tiếng Việt.
