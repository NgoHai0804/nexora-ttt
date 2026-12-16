# Feature Specification: Cải thiện giao diện (UI improvement)

**Feature Branch**: `002-ui-improvement`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Yêu cầu người dùng: "Viết spec mới cải thiện UI" với 8 điểm: (1) viết component để dễ kế thừa; (2) sửa font chữ phù hợp nhiều ngôn ngữ, đặc biệt tiếng Việt; (3) đổi tên sang **Nexora TTT**; (4) đổi màu chủ đạo sang màu cam kiểu Claude; (5) thêm hiệu ứng cho một số thao tác (chụp ảnh, di chuột, cuộn…) kèm khuyến nghị cái nào nên và hiệu ứng là gì; (6) sửa UI phần Cài đặt cho thân thiện; (7) phần khung chat: đưa danh sách trang đang điều khiển vào một khung thu gọn được (icon trang, mỗi trang một dòng) và viết lại text ô nhập về `@` để thêm trang; (8) khuyến nghị dùng icon. Tham chiếu bộ quy chuẩn `stack-kit/specs/web`.

## Clarifications

### Session 2026-12-16

- Q: Spec nằm ở đâu và theo định dạng nào? → A: `specs/002-ui-improvement/` theo định dạng speckit (spec.md, rồi plan.md/tasks.md), có User Stories + FR + Success Criteria.
- Q: Đổi tên "Nexora TTT" áp dụng tới đâu? → A: Toàn bộ sản phẩm — mọi chỗ người dùng thấy "Nanobrowser" (manifest name qua `public/_locales`, chuỗi UI, welcome, Cài đặt/About, README/PRIVACY/docs, logo & brand assets, store listing).
- Q: Màu cam chủ đạo (kiểu Claude) lấy theo đâu? → A: **Cam Claude `#D97757`** — override token Brand của stack-kit (đang `#2563EB`), kèm Hover/Pressed/Disabled/Light; giữ nguyên cấu trúc token và các màu semantic.
- Q: Xử lý font tiếng Việt thế nào? → A: **Nhúng font Inter** (đủ dấu Latin Extended/tiếng Việt) làm asset trong extension — hiển thị đồng nhất mọi máy; là asset, không phải dependency npm.
- Q: Spec viết bằng ngôn ngữ nào? → A: Tiếng Việt (nhất quán với `docs/`).
- Q: "Viết component dễ kế thừa" làm sâu tới đâu? → A: **Tạo UI kit dùng chung** — tách `src/ui` thành bộ component tái sử dụng (Button, IconButton, Field, Card, Chip, Switch, Menu, Tooltip, EmptyState…) có variant + token, rồi migrate `src/side-panel` + `src/options` dùng chung; giữ nguyên hành vi.
- Q: Hiệu ứng động ở mức nào? → A: **Vừa phải, có mục đích** — chỉ hiệu ứng cho phản hồi thao tác (chụp ảnh, gửi, chuyển trang, mở/đóng khung, loading), tôn trọng `prefers-reduced-motion`; không trang trí thừa.

### Session 2026-12-16 (phỏng vấn)

- **Vì sao bây giờ**: chuẩn bị phát hành/demo bản thương hiệu riêng "Nexora TTT".
- **Người dùng**: người dùng cuối tự cài và dùng hằng ngày.
- **Thành công (kiểm được)**: sạch nhận diện + dùng được + không lỗi.
- **Ràng buộc**: một người làm, thời gian là rủi ro chính → chia PR nhỏ, làm hết không hoãn.
- Q: Bộ icon đi hướng nào? → A: **Vendor SVG** trong `src/ui/icons.tsx` theo hình học Tabler; **không thêm dependency** (không dùng `@tabler/icons-react`).
- Q: Extension đã có người dùng/dữ liệu thật chưa? → A: **Sản phẩm mới, chưa có người dùng** — được phép **đổi sạch cả định danh lưu trữ** (khoá `chrome.storage`, tên IndexedDB), không cần di trú.
- Q: Logo/mark mới lấy từ đâu? → A: **Người dùng tự làm/có sẵn**; spec chờ asset để tích hợp, không tự sinh.
- Q: Phát hành lên store nào? → A: **Chrome Web Store + Edge Add-ons** (đúng phạm vi Chrome/Edge trong `AGENTS.md`).
- Q: Phần Cài đặt sửa tới đâu? → A: **Dọn nhẹ, giữ cấu trúc** — thẻ/tiêu đề/gợi ý nhất quán, empty state, phản hồi đã lưu; không tái cấu trúc mục.
- Q: Khung "Trang đang điều khiển" hành xử thế nào? → A: **Thu gọn mặc định khi > 1 trang**; **bấm một dòng thì chuyển sang tab đó**.
- Q: Lấy file font Inter thế nào? → A: **Dùng bản Inter có sẵn** (đủ dấu tiếng Việt), không thêm dev tool subset.
- Q: Hiệu ứng "Ảnh chụp tab" mạnh tới đâu? → A: **Nháy nhẹ ở nút/chip, KHÔNG chớp trắng toàn màn hình**.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Nhận diện mới: "Nexora TTT" với màu cam (Priority: P1)

Người dùng mở tiện ích và thấy sản phẩm đã được đổi tên thành **Nexora TTT** ở mọi nơi họ nhìn thấy (tên extension trên thanh công cụ, tiêu đề và nội dung side panel, trang Welcome, trang Cài đặt/About, tài liệu, logo), và màu chủ đạo là **màu cam** thay vì xanh dương, nhất quán ở chế độ sáng và tối.

**Why this priority**: Đây là thay đổi nhận diện bao trùm mọi màn hình; mọi điểm khác (component, hiệu ứng, Cài đặt) đều vẽ trên nền token mới. Nếu không có nó trước, các thay đổi khác sẽ phải làm lại. Nó cũng là kỳ vọng rõ ràng nhất của người dùng.

**Independent Test**: Cài extension đã build và kiểm tra: tên hiển thị và mọi chuỗi thương hiệu đọc "Nexora TTT"; các nút/thành phần nhấn mạnh (nút Gửi, mục đang chọn, focus ring) mang màu cam; đổi giữa light/dark đều giữ đúng sắc cam.

**Acceptance Scenarios**:

1. **Given** extension đã build và nạp, **When** người dùng xem tên extension và mọi bề mặt UI (panel, welcome, cài đặt, About, tài liệu), **Then** không còn chuỗi "Nanobrowser" nào lộ ra cho người dùng, tất cả đọc "Nexora TTT".
2. **Given** panel đang mở ở chế độ sáng, **When** người dùng nhìn nút hành động chính (Gửi), mục đang chọn ở nav Cài đặt, và viền focus, **Then** chúng dùng màu cam `#D97757` (và các biến thể hover/pressed/disabled tương ứng).
3. **Given** người dùng chuyển sang chế độ tối, **When** giao diện vẽ lại, **Then** màu cam và các màu chữ/nền vẫn đạt tương phản đọc được (tối thiểu AA cho chữ thường).

---

### User Story 2 - Bộ component dùng chung, dễ kế thừa (Priority: P1)

Người đóng góp thêm một màn hình hoặc một thành phần mới bằng cách ghép các component có sẵn trong UI kit (Button, IconButton, Field, Input, Select, Card, Chip, Switch, Menu, Tooltip, EmptyState, Notice…) và design token, thay vì tự viết class rải rác; các màn hình hiện tại (panel và Cài đặt) được chuyển sang dùng chung bộ đó mà hành vi không đổi.

**Why this priority**: Mọi yêu cầu UI còn lại (màu, font, hiệu ứng, Cài đặt, khung trang) được thi hành nhất quán chỉ khi có một bộ component làm nguồn duy nhất. Không có nó, mỗi màn hình sẽ lệch nhau. Đây là điều kiện để các thay đổi sau không sinh nợ kỹ thuật.

**Independent Test**: Chọn một màn hình bất kỳ trong panel và một mục trong Cài đặt; xác nhận cả hai dùng chung component/thẻ/variant từ UI kit, và thêm một nút mới chỉ cần dùng `<Button variant=…>` mà không viết lại class màu/bo góc/focus. Toàn bộ test hiện có vẫn xanh.

**Acceptance Scenarios**:

1. **Given** UI kit đã tồn tại, **When** một người thêm một thành phần mới, **Then** họ có thể chọn một variant có sẵn và không cần hard-code màu/spacing/bo góc/focus.
2. **Given** panel và trang Cài đặt, **When** cả hai vẽ một nút secondary và một thẻ, **Then** chúng trông giống nhau vì cùng component, không vì class trùng lặp.
3. **Given** thay đổi cấu trúc bên trong UI kit (ví dụ đổi bo góc), **When** build lại, **Then** panel và Cài đặt cùng đổi theo mà không sửa từng màn hình.
4. **Given** toàn bộ hành vi cũ (gửi tin, chọn model, ghi âm, chia sẻ tab, phím tắt), **When** chuyển sang UI kit, **Then** không hành vi nào thay đổi; `pnpm lint`, `pnpm type-check`, `pnpm test` đều đạt.

---

### User Story 3 - Chữ đọc đúng ở nhiều ngôn ngữ, đặc biệt tiếng Việt (Priority: P2)

Người dùng đọc giao diện và nội dung agent ở cả ba ngôn ngữ (Anh, Trung giản thể, Trung phồn thể) cùng tiếng Việt (nội dung agent trả lời); mọi dấu tiếng Việt hiển thị đúng, không bị mất dấu hay rơi vào font thay thế trông lệch.

**Why this priority**: Font hiện tại dùng font hệ thống và một serif cho câu trả lời; serif này che dấu tiếng Việt kém và khác nhau giữa các máy. Sai dấu làm văn bản khó đọc và trông thiếu chuyên nghiệp. Ưu tiên sau nhận diện và component vì nó là lớp trình bày, không chặn cấu trúc.

**Independent Test**: Đặt ngôn ngữ giao diện và nội dung có dấu tiếng Việt (ví dụ "Cài đặt", "Tùy chọn", "Đường dẫn"), kiểm tra trên Windows, macOS và ở cả light/dark: không ký tự nào rơi sang font khác; khoảng cách dòng ổn định.

**Acceptance Scenarios**:

1. **Given** UI đang chạy, **When** hiển thị câu có đủ dấu tiếng Việt ở panel, Cài đặt và trong câu trả lời của agent, **Then** mọi ký tự dùng cùng một font và dấu hiển thị đúng.
2. **Given** một máy không có font Inter cài sẵn, **When** mở tiện ích, **Then** font vẫn hiển thị đúng vì được nhúng trong extension (không phụ thuộc máy người dùng, không gọi mạng).
3. **Given** người dùng bật "giảm chuyển động" hoặc dùng cỡ chữ lớn của trình duyệt, **When** đọc, **Then** chữ vẫn rõ, không tràn khỏi khung, thứ bậc tiêu đề/đoạn vẫn đúng.

---

### User Story 4 - Khung "Trang đang điều khiển" thu gọn được và gợi ý `@` rõ ràng (Priority: P2)

Trong khung chat, danh sách các trang agent đang điều khiển nằm trong **một khung thu gọn được**: mỗi trang một dòng kèm icon (favicon) của trang, tiêu đề và tên miền; khung mở/đóng được để không chiếm chỗ khi có nhiều trang. Ô nhập có placeholder/giợi ý viết lại dễ hiểu, nói rõ gõ `@` để thêm trang.

**Why this priority**: Đây là thay đổi tương tác cụ thể người dùng yêu cầu, ảnh hưởng trực tiếp luồng làm việc hằng ngày khi agent mở nhiều tab. Xếp sau nhận diện và component vì nó dùng lại các component/thẻ vừa tạo.

**Independent Test**: Chia sẻ nhiều tab vào một cuộc trò chuyện; khung trang hiện một dòng mỗi tab với favicon; đóng/mở khung hoạt động; gõ `@` trong ô nhập mở danh sách tab kèm icon và lọc theo chữ đã gõ; placeholder nói rõ cách dùng `@`.

**Acceptance Scenarios**:

1. **Given** cuộc trò chuyện đang điều khiển nhiều trang, **When** người dùng xem khung "Trang đang điều khiển", **Then** mỗi trang hiện một dòng có favicon (hoặc icon thay thế khi thiếu favicon), tiêu đề rút gọn và tên miền.
2. **Given** khung đang mở, **When** người dùng bấm tiêu đề khung, **Then** khung thu gọn (chỉ còn tiêu đề kèm số lượng trang) và mở lại được; trạng thái được giữ khi vẽ lại.
3. **Given** người dùng gõ `@` trong ô nhập, **When** danh sách tab hiện ra, **Then** mỗi mục có favicon, tiêu đề và tên miền, lọc theo chữ sau `@`, và chọn một mục sẽ thêm trang vào cuộc trò chuyện.
4. **Given** khung không có trang nào, **When** panel mở, **Then** khung không chiếm chỗ trống vô nghĩa (ẩn hoặc chỉ còn gợi ý ngắn trong ô nhập).
5. **Given** ngôn ngữ giao diện khác, **When** xem placeholder và nhãn khung, **Then** chuỗi đã được dịch ở cả ba ngôn ngữ, không còn tiếng Anh lẫn.

---

### User Story 5 - Trang Cài đặt thân thiện hơn (Priority: P3)

Người dùng mở Cài đặt và thấy bố cục rõ ràng, dễ quét: các mục nhóm theo thẻ có tiêu đề, phụ đề giải thích, điều khiển (switch/nút/chọn) nhất quán và dễ bấm, có trạng thái rỗng/không có dữ liệu dễ hiểu, và phản hồi khi lưu.

**Why this priority**: Cài đặt hiện dùng nhiều thẻ và class tự viết, lệch nhau; làm thân thiện giúp người mới cấu hình model/quyền nhanh hơn. Xếp P3 vì không chặn luồng chat và phụ thuộc UI kit.

**Independent Test**: Mở từng mục Cài đặt (Chung, Providers, Quyền, Phím tắt, Bộ nhớ, Dữ liệu, About); xác nhận bố cục thẻ nhất quán, nhãn + gợi ý dễ hiểu, switch/nút dùng cùng component, và mọi chuỗi được dịch ở ba ngôn ngữ.

**Acceptance Scenarios**:

1. **Given** mở Cài đặt, **When** xem thanh mục bên trái và nội dung, **Then** mục đang chọn nổi bật rõ, mỗi nhóm là một thẻ có tiêu đề và gợi ý.
2. **Given** một danh sách rỗng (ví dụ chưa có provider, chưa có phím tắt), **When** xem, **Then** có trạng thái rỗng kèm hướng dẫn bước tiếp theo thay vì khoảng trắng.
3. **Given** người dùng đổi một tuỳ chọn, **When** giá trị được lưu, **Then** có phản hồi nhẹ (ví dụ đã lưu) và điều khiển phản ánh trạng thái mới.
4. **Given** màn hình hẹp (cửa sổ nhỏ), **When** xem Cài đặt, **Then** bố cục dồn cột, không tràn ngang, mọi điều khiển còn bấm được.

---

### User Story 6 - Hiệu ứng có mục đích cho các thao tác chính (Priority: P3)

Khi người dùng thực hiện các thao tác chính — gửi tin, chụp ảnh trang, di chuột qua điều khiển, cuộn khung chat, mở/đóng khung trang, mở trình chọn `@`/`/` — có phản hồi thị giác nhẹ, nhất quán, giúp biết "đã xảy ra việc gì"; người bật "giảm chuyển động" không thấy chuyển động.

**Why this priority**: Hiệu ứng là lớp hoàn thiện, không chặn chức năng; nhưng nó nâng cảm giác mượt và tin cậy. Xếp P3 và giới hạn ở mức "vừa phải, có mục đích".

**Independent Test**: Thực hiện lần lượt: gửi một tin, chọn "Ảnh chụp tab", di chuột qua nút và mục danh sách, cuộn khung chat, mở/đóng khung trang, gõ `@`; xác nhận mỗi thao tác có phản hồi như bảng ở mục Motion Catalog. Bật `prefers-reduced-motion` và lặp lại: không còn chuyển động, chức năng vẫn đúng.

**Acceptance Scenarios**:

1. **Given** panel đang mở, **When** người dùng chọn "Ảnh chụp tab", **Then** có phản hồi tức thời cho việc chụp và chip ảnh xuất hiện với hiệu ứng vào nhẹ.
2. **Given** người dùng gửi một tin, **When** tin được thêm vào khung chat, **Then** tin mới xuất hiện với hiệu ứng vào ngắn và không gây nhảy bố cục khi agent đang stream.
3. **Given** người dùng cuộn khung chat lên, **When** có tin mới, **Then** nút "xuống tin mới nhất" hiện ra và cuộn tới tin mới hoạt động; khi bật giảm chuyển động, việc cuộn là tức thời.
4. **Given** mọi hiệu ứng đã thêm, **When** bật `prefers-reduced-motion: reduce`, **Then** mọi chuyển động bị vô hiệu (theo quy tắc đã có trong `src/ui/index.css`), không có animation nào còn chạy.

---

### User Story 7 - Bộ icon nhất quán (Priority: P3)

Mọi icon trong panel và Cài đặt theo cùng một hệ: nét mảnh, cùng độ dày, cùng lưới và cùng bộ kích thước; các chỗ cần icon mới (thu gọn khung, chụp ảnh, favicon thay thế…) có icon phù hợp thay vì chữ hoặc ký hiệu thô.

**Why this priority**: Icon đồng nhất giúp giao diện trông chỉn chu và dễ nhận biết chức năng. Xếp P3 vì nó là chi tiết hoàn thiện đi kèm các thay đổi trên.

**Independent Test**: Kiểm tra icon ở panel (header, composer, khung trang) và Cài đặt (nav, thẻ): cùng độ dày nét và bộ kích thước 16/20/24; chỗ icon đứng một mình có vùng bấm đủ lớn; icon trang trong khung và trình `@` dùng favicon thật, có icon thay thế khi thiếu.

**Acceptance Scenarios**:

1. **Given** bất kỳ màn hình nào, **When** hai icon cạnh nhau được so, **Then** chúng cùng độ dày nét, cùng lưới 24 và cùng một bộ màu token.
2. **Given** cần một chức năng mới (thu gọn khung, chụp ảnh), **When** gán icon, **Then** có icon phù hợp theo hệ icon đã chọn, không dùng chữ thay icon.
3. **Given** một tab không có favicon hợp lệ, **When** hiện trong khung/trình `@`, **Then** có icon thay thế nhất quán thay vì ảnh vỡ.

---

### Edge Cases

- **Đổi tên sạch vì là sản phẩm mới**: vì chưa có người dùng, tên hiển thị **và** định danh lưu trữ (khoá `chrome.storage` tiền tố `nb.`, tên IndexedDB, tên kho hội thoại/tệp) được đổi cùng lúc, không cần di trú; nhưng phải đổi **nhất quán** để không đọc/ghi lệch khoá làm mất cấu hình ngay trong lúc phát triển. Chuỗi thương hiệu trong prompt hệ thống của agent và báo cáo xuất phải khớp tên mới nếu người dùng thấy.
- **Tương phản màu cam**: `#D97757` với chữ trắng cho nút chính là chấp nhận được ở kích thước lớn/nút; với **chữ là liên kết** trên nền sáng, phải dùng biến thể đậm hơn để đạt AA (định nghĩa token `link` riêng, không dùng nguyên `#D97757` cho chữ nhỏ trên nền sáng).
- **Font nhúng**: font phải đi kèm trong bản build (không tải từ mạng, không vi phạm CSP của MV3); nếu không kèm được thì phải nêu rõ và có font dự phòng hợp lệ; bật `font-display` phù hợp để tránh nhấp nháy chữ.
- **Khung trang khi có nhiều trang hoặc tiêu đề rất dài**: tiêu đề rút gọn (một dòng) và khung cuộn được; khung thu gọn mặc định khi số trang vượt một ngưỡng để không chiếm chỗ của khung chat.
- **Trang không có favicon hoặc favicon lỗi**: dùng icon thay thế; không để ảnh vỡ hay ô trống.
- **Hiệu ứng khi agent đang stream**: không thêm hiệu ứng nào gây nhảy bố cục hoặc tranh chấp cuộn khi có tin mới đang chảy vào.
- **`prefers-reduced-motion`**: mọi hiệu ứng mới phải tắt/giảm theo thiết lập này (đã có sẵn quy tắc trong dự án); không có ngoại lệ.
- **Ngôn ngữ giao diện**: mọi chuỗi mới (placeholder, nhãn khung, gợi ý Cài đặt) phải có ở cả ba catalogue (`en`, `zh_CN`, `zh_TW`) và không lẫn ngôn ngữ.
- **Không đổi hành vi lớp điều khiển trình duyệt**: các bất biến của `src/browser-control/` và ranh giới agent không thay đổi; spec này chỉ chạm lớp UI.
- **Không thêm tính năng ngoài phạm vi**: tuân theo `AGENTS.md` (ví dụ skills do model nạp, site notes, bộ nhớ lưu, MCP…) — nếu muốn thêm phải hỏi riêng.

## Requirements *(mandatory)*

### Functional Requirements

**A. Nhận diện và đổi tên (US1)**

- **FR-001**: Sản phẩm MUST hiển thị tên **"Nexora TTT"** ở mọi chỗ người dùng thấy: tên extension (qua `public/_locales/*/messages.json` và `manifest` name/description/action title), tiêu đề panel, trang Welcome, trang Cài đặt và About, chuỗi thương hiệu trong prompt hệ thống và báo cáo người dùng thấy, README/PRIVACY/docs, và listing store. Không được còn chuỗi "Nanobrowser" lộ ra cho người dùng.
- **FR-002**: Asset thương hiệu (logo ngang, mark, ảnh nền `wave`, `panel-wave`, icon) MUST được cập nhật để mang tên/nhận diện "Nexora TTT" và tông cam; nếu một asset chưa kịp làm lại thì phải nêu rõ trong change, không để logo cũ lẫn vào.
- **FR-003**: Vì đây là **sản phẩm mới, chưa có người dùng**, Feature MUST đổi **sạch cả định danh lưu trữ** — tiền tố khoá `chrome.storage` (`nb.*`), tên IndexedDB và các tên kho lưu (`src/store/db.ts`) — cùng tên hiển thị, **không cần bước di trú**; vẫn phải kiểm không có dữ liệu nào bị mồ côi trong lúc phát triển.
- **FR-004**: Repo MUST ghi lại rõ cái gì đã đổi (tên hiển thị, định danh lưu trữ, `package.json` name, URL repo, namespace phân tích) để người đọc biết phạm vi đổi tên; URL repo/loại giấy phép không đổi trừ khi người dùng yêu cầu riêng.

**B. Design token (US1, US6, US7)**

- **FR-005**: Hệ màu MUST lấy cấu trúc token của bộ quy chuẩn web (Base cấp 1 → alias cấp 2 cho Text/Icon/Stroke/Bg) và **override Brand sang cam** với Default `#D97757`, kèm các biến thể Hover, Pressed, Disabled và Light (selected/hover/pressed) định nghĩa bằng token, áp cho cả light và dark.
- **FR-006**: Token MUST định nghĩa riêng một màu cho **chữ liên kết** đủ tương phản AA trên nền sáng (đậm hơn `#D97757`), không dùng nguyên màu Brand cho chữ nhỏ.
- **FR-007**: Token MUST giữ/định nghĩa các màu semantic (Info, Warning, Danger, Success, Neutral) theo bảng của bộ quy chuẩn; mọi component dùng semantic, không hard-code hex rải rác ngoài token.
- **FR-008**: Token MUST định nghĩa thang chữ và trọng lượng theo bộ quy chuẩn (ví dụ Body Regular 13/18 mặc định, H1/H2/H3), cùng bo góc, khoảng cách và focus ring thống nhất; mọi màn hình lấy từ token.

**C. UI kit dùng chung (US2)**

- **FR-009**: MUST tồn tại một bộ component dùng chung (UI kit) gồm ít nhất: Button (variant primary/secondary/ghost/danger/link), IconButton, Field (label + hint), Input, Select, Card, Chip/badge, Switch, Menu/popover, Tooltip, Notice/Alert, EmptyState, và bộ icon. Mỗi component có API ổn định qua prop và biến thể, không lộ hex/spacing cứng cho người dùng.
- **FR-010**: `src/side-panel` và `src/options` MUST được chuyển sang dùng UI kit cho các thành phần tương ứng, sao cho cùng một thành phần (nút secondary, thẻ, switch) trông và hành xử giống nhau ở cả hai nơi.
- **FR-011**: Việc chuyển sang UI kit MUST không đổi hành vi: luồng gửi tin, chọn model/effort, chế độ quyền, ghi âm, tệp đính kèm, chia sẻ tab, phím tắt, lịch sử, thẻ Ask, và các kiểm tra/hiệu ứng hiện có đều giữ nguyên; `pnpm lint`, `pnpm type-check`, `pnpm test` phải đạt.
- **FR-012**: Trạng thái rỗng/đang tải/lỗi MUST dùng component chung (EmptyState, spinner/skeleton, Notice) thay vì mỗi màn hình tự vẽ.

**D. Kiểu chữ và font tiếng Việt (US3)**

- **FR-013**: Extension MUST nhúng font **Inter** (đủ dấu tiếng Việt/Latin Extended) làm asset cục bộ, không tải từ mạng; Inter dùng cho toàn bộ UI và cho câu trả lời của agent (thay cho font serif hiện tại che dấu kém), trừ mã nguồn vẫn dùng font mono.
- **FR-014**: Font MUST đặt `font-display` hợp lý và có font dự phòng; chữ ở cả ba ngôn ngữ giao diện và nội dung tiếng Việt phải hiển thị đúng dấu, không rơi sang font thay thế trông lệch.
- **FR-015**: Thang chữ, khoảng cách dòng và thứ bậc tiêu đề MUST theo token (FR-008) và chịu được cỡ chữ lớn của trình duyệt mà không tràn khỏi khung.

**E. Khung trang đang điều khiển và `@` (US4)**

- **FR-016**: Khung chat MUST hiển thị các trang agent đang điều khiển trong **một khung thu gọn được**: một tiêu đề khung (kèm icon và số lượng trang) và một dòng cho mỗi trang gồm favicon của trang (hoặc icon thay thế), tiêu đề rút gọn và tên miền. **Bấm một dòng MUST chuyển sang tab đó** (đưa tab và cửa sổ của nó lên trước).
- **FR-017**: Khung MUST mở/đóng được bằng bấm vào tiêu đề (có `aria-expanded`/`aria-controls`), giữ trạng thái qua vẽ lại, và **thu gọn mặc định khi có nhiều hơn một trang**; khi không có trang nào thì không chiếm chỗ vô nghĩa.
- **FR-018**: Mỗi dòng trang MUST cho phép bỏ chia sẻ trang đó (hành vi hiện có), và việc thêm/bỏ trang phải cập nhật khung đúng.
- **FR-019**: Ô nhập MUST có placeholder/giợi ý **viết lại dễ hiểu**, nói rõ gõ `@` để thêm trang và (nếu còn) `/` để chạy phím tắt; khi gõ `@`, danh sách tab hiện kèm favicon + tên miền và lọc theo chữ sau `@`.
- **FR-020**: Mọi chuỗi mới của mục này MUST có ở cả ba catalogue ngôn ngữ.

**F. Cài đặt thân thiện (US5)**

- **FR-021**: Trang Cài đặt MUST dùng bố cục thẻ nhất quán (tiêu đề nhóm + phụ đề giải thích), thanh mục bên trái với mục đang chọn rõ ràng (dùng UI kit), và điều khiển (switch/nút/chọn) nhất quán, dễ bấm.
- **FR-022**: Mỗi mục/section MUST có trạng thái rỗng dễ hiểu kèm bước tiếp theo (ví dụ chưa có provider → mời thêm provider), thay vì khoảng trắng.
- **FR-023**: Việc lưu tuỳ chọn MUST có phản hồi nhẹ (đã lưu) và điều khiển phản ánh trạng thái mới; các hành động phá huỷ dùng variant danger theo token.
- **FR-024**: Trang Cài đặt MUST responsive: ở bề rộng hẹp dồn một cột, không tràn ngang, không mất chức năng.

**G. Hiệu ứng có mục đích (US6)**

- **FR-025**: MUST thêm hiệu ứng cho các thao tác chính theo **Motion Catalog** dưới đây, ở mức vừa phải; không thêm hiệu ứng trang trí ngoài danh sách này trừ khi người dùng yêu cầu.
- **FR-026**: Mọi hiệu ứng MUST tôn trọng `prefers-reduced-motion` (đã có quy tắc trong `src/ui/index.css`); khi bật, chuyển động bị vô hiệu, chức năng giữ nguyên.
- **FR-027**: Hiệu ứng MUST không gây nhảy bố cục (CLS) hay tranh chấp cuộn, đặc biệt khi agent đang stream tin nhắn.

**H. Bộ icon (US7)**

- **FR-028**: Mọi icon MUST theo một hệ thống nhất: nét mảnh đồng nhất, cùng lưới vẽ và bộ kích thước 16/20/24; icon đứng riêng một mình có vùng bấm đủ lớn; màu icon theo token (icon-primary/strong/accent/semantic).
- **FR-029**: Các chức năng cần icon mới (thu gọn/mở khung trang, chụp ảnh, favicon thay thế, mở rộng/thu gọn) MUST có icon phù hợp, không dùng chữ thay icon; favicon lỗi/thiếu MUST có icon thay thế nhất quán.

**I. Ràng buộc chung**

- **FR-030**: Feature MUST chỉ chạm lớp UI (`src/ui`, `src/side-panel`, `src/options`, `entrypoints/*.html`, `public/`, `tailwind.config.ts`, catalogues ngôn ngữ, docs/asset thương hiệu); các bất biến của `src/browser-control/` và ranh giới agent trong `AGENTS.md` MUST giữ nguyên.
- **FR-031**: Feature MUST tuân theo `AGENTS.md`/`CONTRIBUTING.md`: không thêm dependency mới (kể cả thư viện icon) nếu chưa được duyệt — mọi nhu cầu như vậy phải được nêu thành đề xuất để người dùng quyết; dùng `pnpm`; `import type` cho import chỉ kiểu; một thay đổi mỗi nhánh/PR.
- **FR-032**: Feature MUST không đưa vào bất kỳ tính năng "ngoài bản phát hành đầu tiên" nào; chỉ cải thiện giao diện của cái đang có.

### Design Token bắt buộc *(đề xuất giá trị, chỉnh khi thực thi)*

| Token | Light | Dark | Ghi chú |
|---|---|---|---|
| Brand / Default | `#D97757` | `#E08C6F` | Cam Claude, fill nút chính / điểm nhấn |
| Brand / Hover | `#C2603F` | `#EBA087` | |
| Brand / Pressed | `#A84E31` | `#D97757` | |
| Brand / Disabled | `#F0BBA6` | `#5A3A2E` | nền pastel khi disabled |
| Brand / Light (selected) | `#FBF1EC` | `#2A1C16` | nền mục đang chọn |
| Link (chữ) | `#B04A2C` | `#E8A184` | đạt AA trên nền sáng cho chữ nhỏ |
| Text primary | `#1F1F1F` | `#F2EFEC` | theo Neutral 950 |
| Text secondary | `#5D5D5D` | `#B8B2AC` | |
| Surface / Card | `#FFFFFF` | `#1B1A19` | |
| Border | `#E4E4E4` | `#33302D` | |
| Focus ring | `#D97757` | `#E08C6F` | 2px, offset 2px |

> Các màu semantic (Warning/Danger/Success/Info) và thang Neutral đầy đủ lấy theo bộ quy chuẩn web; chỉ Base Brand và Link được override.

### Motion Catalog *(US6 — cái nào thêm hiệu ứng và hiệu ứng gì)*

| # | Chức năng / thao tác | Hiệu ứng đề xuất | Khi giảm chuyển động |
|---|---|---|---|
| 1 | Gửi tin nhắn (nút Gửi) | Nút nhún nhẹ khi nhấn; tin mới trượt lên + mờ dần vào khung (~160ms) | Hiện ngay |
| 2 | Chụp ảnh trang ("Ảnh chụp tab") | Nháy nhẹ ở nút và chip ảnh xuất hiện với scale-in nhẹ; **không chớp trắng toàn màn hình** | Hiện chip ngay |
| 3 | Agent đang chạy (activity) | Thanh hoạt động có shimmer/typing nhẹ quanh spinner (giữ spinner hiện có) | Giữ spinner tĩnh |
| 4 | Di chuột (hover) | Nút/chip/mục đổi màu nền soft + màu chữ/viền, chuyển ~120ms | Đổi màu tức thời |
| 5 | Cuộn khung chat | Header dính hiện bóng khi cuộn; nút "xuống tin mới nhất" hiện/ẩn; cuộn tới tin mới mượt | Cuộn tức thời, không bóng |
| 6 | Mở/đóng khung "Trang đang điều khiển" | Chiều cao mở/đóng mượt + chevron xoay 180° | Mở/đóng tức thời |
| 7 | Trình chọn `@` và launcher `/` | Popover mờ + scale vào (~120ms); mục được chọn đổi nền có chuyển | Hiện ngay |
| 8 | Thêm/bỏ trang (chip trong khung) | Chip vào/ra nhẹ; danh sách co giãn | Hiện/ẩn ngay |
| 9 | Menu chế độ quyền / chọn model | Popover mờ + scale vào | Hiện ngay |
| 10 | Ghi âm giọng nói | Giữ pulse đỏ hiện có; thêm vòng nhấp nháy khi đang ghi | Giữ tĩnh |
| 11 | Sao chép (Copy) | Biểu tượng đổi thành dấu ✓ mờ dần trong ~1s | Đổi ngay, không mờ |
| 12 | Điều hướng trong Cài đặt | Mục đang chọn được "pill" nền cam nhạt có chuyển; nội dung mờ vào ngắn | Bỏ trượt |
| 13 | Thẻ Ask/quyền xuất hiện | Thẻ trượt/mờ vào nhẹ | Hiện ngay |
| 14 | Viền sáng trên trang (working indicator) | Giữ hiệu ứng glow hiện có; không thêm | Giữ tĩnh |

**Không thêm hiệu ứng cho**: cuộn theo kiểu parallax, hiệu ứng khi đang stream tin nhắn (gây giật), hiệu ứng lặp vô hạn không mục đích, bất kỳ chuyển động nào không tôn trọng `prefers-reduced-motion`.

### Icon Set *(US7 — khuyến nghị)*

- **Nguồn & kiểu**: theo bộ quy chuẩn web — icon **outline, nét 1.5px**, lưới 24, kích thước 16/20/24, bo góc ngoài 3px/chi tiết 2px; nguồn tham chiếu **Tabler Icons (outline)**.
- **Hiện trạng cần chỉnh**: icon đang vẽ tay ở nét **1.8px** trong `src/ui/icons.tsx`; cần đưa về 1.5px và bổ sung icon còn thiếu.
- **Icon cần bổ sung (đề xuất)**: chevron xuống/lên (thu gọn khung), ảnh chụp/camera, mở rộng–thu gọn khung, quả địa cầu (favicon thay thế), thông tin/cảnh báo (Notice), liên kết ngoài, ghim, vòng xoay loading.
- **Favicon trang**: dùng favicon thật khi có (đã sanitize chỉ http/https, `referrerPolicy=no-referrer`); khi thiếu/lỗi dùng icon thay thế (ví dụ quả địa cầu hoặc avatar chữ cái đầu của tên miền) — chốt một cách và dùng nhất quán.
- **Quyết định (đã chốt)**: **tự vẽ/vendor SVG** cần thiết trong `src/ui/icons.tsx` theo đúng hình học trên; **không thêm dependency** (không dùng `@tabler/icons-react`).

### Key Entities *(bao gồm nếu tính năng liên quan dữ liệu)*

- **Design Token**: tập biến màu/khoảng cách/bo góc/kiểu chữ/đổ bóng, cấp 1 (Base) và cấp 2 (alias Text/Icon/Stroke/Bg); Brand override sang cam; nguồn duy nhất cho mọi component.
- **UI Kit component**: thành phần dùng chung có prop/variant (Button, IconButton, Field, Input, Select, Card, Chip, Switch, Menu, Tooltip, Notice, EmptyState, bộ icon); không lộ giá trị cứng.
- **Brand/Asset**: logo, mark, ảnh nền và icon mang tên "Nexora TTT" và tông cam.
- **ControlledPagesPanel (khung trang)**: khung thu gọn được trong panel; mỗi mục là một tab đang điều khiển (favicon, tiêu đề, tên miền, hành động bỏ chia sẻ); có trạng thái mở/đóng.
- **Locale catalogue**: ba tệp `en`, `zh_CN`, `zh_TW`; mỗi chuỗi mới phải có ở cả ba.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 0 chuỗi "Nanobrowser" lộ ra cho người dùng trong bản build; 100% chỗ người dùng thấy đọc "Nexora TTT" (tên extension, panel, welcome, Cài đặt/About, tài liệu, store).
- **SC-002**: 100% hành động nhấn mạnh (nút chính, mục đang chọn, focus ring) dùng token Brand cam; không còn nút/điểm nhấn màu xanh dương cũ lẫn vào ở light lẫn dark.
- **SC-003**: Chữ liên kết và chữ thường đạt tương phản WCAG **AA** trên nền của nó ở cả light và dark (kiểm tra trên bảng token).
- **SC-004**: Cả hai màn hình (panel và Cài đặt) dùng chung UI kit cho nút/thẻ/switch/nhập liệu; 0 chỗ hard-code hex ngoài token trong component (lint/theo dõi bằng review).
- **SC-005**: 100% ký tự có dấu tiếng Việt hiển thị đúng ở cả ba ngôn ngữ UI và trong trả lời của agent, trên Windows/macOS, vì Inter được nhúng cục bộ (không phụ thuộc font máy).
- **SC-006**: Khung "Trang đang điều khiển" hiện một dòng mỗi trang có favicon/icon thay thế; mở/đóng được; gõ `@` mở danh sách tab kèm icon và lọc đúng.
- **SC-007**: Mọi chuỗi mới có mặt ở cả ba catalogue ngôn ngữ; test catalogue hiện có (`src/ui/__tests__/catalogues.test.ts`) đạt.
- **SC-008**: Mọi hiệu ứng trong Motion Catalog bị vô hiệu khi bật `prefers-reduced-motion`, và không gây nhảy bố cục khi agent stream.
- **SC-009**: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt sau thay đổi; không hành vi cũ nào bị phá (các kiểm tra/bài test hiện có vẫn xanh).
- **SC-010**: Trang Cài đặt dùng được ở bề rộng hẹp (một cột) và ở bề rộng lớn (thanh mục + nội dung), mọi điều khiển bấm được, danh sách rỗng có hướng dẫn.

## Assumptions

- Đây là thay đổi **thuần giao diện**: không thay đổi hành vi lớp điều khiển trình duyệt, ranh giới agent, hay luồng nghiệp vụ; các bất biến trong `AGENTS.md` giữ nguyên.
- Bộ quy chuẩn `stack-kit/specs/web` là **nguồn token/pattern** được tham chiếu (màu, kiểu chữ, icon, nút, bố cục, empty state, chat AI); dự án áp dụng cấu trúc của nó nhưng **override Brand sang cam `#D97757`** và dùng font **Inter**.
- Inter là font hỗ trợ đầy đủ dấu tiếng Việt (Latin Extended); font được **nhúng cục bộ** trong extension, không gọi mạng, tương thích CSP MV3.
- Đây là **sản phẩm mới, chưa có người dùng**, nên việc đổi tên áp cho **cả** phần người dùng thấy **và** định danh lưu trữ (khoá `nb.*`, IndexedDB), đổi sạch một lần, không cần di trú.
- Bộ icon là **SVG tự vẽ/vendor** trong `src/ui/icons.tsx` theo hình học của bộ quy chuẩn; **không thêm dependency** icon.
- Font Inter dùng **bản có sẵn đủ dấu tiếng Việt**, nhúng cục bộ; không thêm dev tool subset.
- Phát hành cho **Chrome Web Store và Edge Add-ons**; asset store làm cho cả hai.
- Mức hiệu ứng là **vừa phải, có mục đích**, giới hạn ở danh mục đã liệt kê và tuân thủ `prefers-reduced-motion`.
- Việc gộp nhiều thay đổi vào một spec là để thiết kế nhất quán, nhưng khi thực thi vẫn theo `CONTRIBUTING.md`: **một thay đổi mỗi nhánh/PR**; spec này nên được tách thành các nhánh nhỏ khi làm (token/nhận diện, UI kit, font, khung trang, Cài đặt, hiệu ứng, icon).
- Các quyết định đã chốt ở phiên phỏng vấn (icon vendor, đổi sạch định danh, logo do người dùng làm, Chrome + Edge, Cài đặt dọn nhẹ, khung trang thu gọn khi > 1 và bấm để chuyển tab, Inter bản có sẵn, không chớp toàn màn hình). Việc **còn lại** cần chốt khi thực thi: giá trị token chính xác sau khi kiểm tương phản AA, cách favicon thay thế (quả địa cầu hay avatar chữ cái), và tích hợp logo/mark khi người dùng cung cấp asset.
