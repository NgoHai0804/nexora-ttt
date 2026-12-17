# Feature Specification: Điều khiển web có DOM và vùng đồ họa (hybrid browser control)

**Feature Branch**: `012-hybrid-browser-control`

**Created**: 2026-12-17

**Status**: Draft

**Input**: Người dùng giao việc cho một agent trong side panel trên web vẽ giao diện bằng HTML canvas 2D hoặc WebGL, kể cả khi menu, nhãn, đối tượng và dấu chọn đều nằm trong ảnh. Luồng kết hợp DOM và canvas áp dụng khi trang có cả hai. Hai skill theo ứng dụng là Google Sheets và Google Colab.

**Phụ thuộc**: `specs/008-selector-point-targets` (point/selector target, screenshot, CSS pixel của ảnh gần nhất), `specs/009-agent-tool-guidance` (hướng dẫn tool trong `src/agent/prompt.ts`), `specs/004-console-network-resource` (console/network/resource), `specs/005-skills-system` / `006-agent-authored-skills` (store `SKILL.md`, duyệt + bật), `specs/007-page-script` (script luôn hỏi). Chạy sau các spec trên vì mô tả và dùng chúng.

## Clarifications

### Session 2026-12-17

- Q: Hai skill theo ứng dụng (Google Sheets, Google Colab) ở FR-04 đưa vào sản phẩm theo cách nào? → A: **Kèm sẵn khi cài (seed)** — thêm nguồn skill `builtin`, gieo **một lần**, **bật sẵn**, model-nạp, khoá site; **không** ghi đè skill cùng tên đã có của người dùng/agent.
- Q: FR-05 (so sánh trước/sau) là code hay báo cáo tay? → A: **Code** — mở rộng **bộ eval thật** trong repo (`src/background/checks/eval.ts`, `eval-tasks.ts`; chạy tay, không ở CI), đo các trường FR-05 yêu cầu.
- Q: Cơ chế seed hoạt động thế nào? → A: Thêm nguồn `builtin` (`src/store/types.ts`) + bump `DB_VERSION` (`src/store/db.ts`); gieo một lần khi store chưa có; **bật sẵn**; không ghi đè skill cùng tên; Settings → Skills hiện nhãn nguồn mới ở **cả bốn** catalogue.
- Q: Có sắp lại spec theo template Spec Kit chuẩn không? → A: **Có** — thêm User Stories và Success Criteria có mã, giữ nguyên nội dung và liên kết nguồn.
- Q: FR-06 chốt tiêu chí đạt/không đạt thế nào? → A: **Không-hồi-quy + ngân sách ảnh cứng** — hoàn tất đúng ≥ baseline, **0** tác động sai đích, **0** dispatch lặp; ca canvas 1 click = **1** ảnh định vị + **1** ảnh xác minh; fixture lai có danh sách DOM định danh được cả đích và kết quả = **0** ảnh; **báo** trung vị số lượt model/tool call/ảnh/thời gian, **không** đặt % giảm cứng.
- Q: Bản seed skill Sheets nên gồm gì? → A: **Tách nhiều skill nhỏ** — `google-sheets-read`, `google-sheets-write`, `google-sheets-advanced` (cùng khoá `docs.google.com`) và `google-colab` (khoá `colab.research.google.com`); mỗi skill **một việc**, gọn, có **tình huống dừng**.
- Q: Skill cũ (`google-sheets-agent-skill.md` **33.604** ký tự; `…-v2.md` **20.011** ký tự — vượt trần body **20.000**; hai tài liệu nâng cao **trùng nhau** và **không có front matter**) xử thế nào? → A: Viết lại thành các skill **gọn ≤ trần**; **gộp hai tài liệu nâng cao trùng nhau** thành một skill; **không** kèm hai tệp nâng cao như skill riêng.
- Q: Hiện tượng "gọi web lặp mãi mà không ra kết quả" khi dùng skill cũ xử ở đâu? → A: Thêm **luật chống lặp toàn cục** trong prompt (không lặp **call y hệt**; sau **một** lần không hiệu quả thì **quan sát lại**; vẫn không xong thì **báo chưa xác minh / bàn giao**) + **tình huống dừng** trong mỗi skill + **eval tái hiện vòng lặp** (baseline cũ vs đề xuất).

`unresolved_clarifications: 0`.

## Bối cảnh

Ba cải thiện đều nằm ở **cách agent làm việc trên web dựng giao diện bằng canvas/WebGL** và ở **hai skill theo ứng dụng** (Sheets, Colab), cộng một phép đo trước/sau để chứng minh không hồi quy. Phần lớn là **hướng dẫn** (prompt + mô tả tool + nội dung skill) và **cơ chế trình bày lại đúng** vùng đồ họa; lớp điều khiển trình duyệt giữ nguyên bất biến và tận dụng cơ chế point đã có ở spec 008.

Hiện trạng đo được (không suy đoán):

- Spec 008 và 009 đã bao phủ target (ref/selector/point) và hướng dẫn dùng tool. Trong `src/agent/prompt.ts:64`, chỉ dẫn chẩn đoán sau một thao tác không có hiệu ứng hiện đưa agent sang **console/network** và gợi ý **script**. Đây là điểm cần thay cụ thể cho tình huống **canvas đổi hình nhưng DOM không đổi**.
- `src/browser-control/core/__tests__/point-target.test.ts` đã kiểm tra CSS pixel và một số trường hợp **ảnh cũ** (cần screenshot trước, từ chối point sau khi có thao tác hoặc tài liệu mới).
- `src/store/skills.ts` đối chiếu site theo **hostname** (`siteOf`), nên `docs.google.com` phủ cả Docs lẫn Sheets: một skill khoá `docs.google.com` phải tự kiểm **ngữ cảnh trang**.
- Store chưa có cơ chế skill **mặc định**: skill do người dùng tạo hoặc do agent đề xuất (duyệt + bật). `SkillSource = 'user' | 'agent'`; `DB_VERSION = 2`.
- Bộ eval thật (`src/background/checks/eval.ts`, `eval-tasks.ts`) đã ghi lại `calls` mỗi lượt, chạy tay.
- **Skill Sheets cũ dùng thật bị lặp**: `google-sheets-agent-skill.md` (**33.604** ký tự) và `google-sheets-agent-skill-v2.md` (**20.011**) đều **vượt trần `BODY_CUT` = 20.000** ⇒ bị cắt khi nạp; hai tài liệu nâng cao (`google-sheets-native-objects.md` **15.290**, `google-sheets-pivot-slicer-conditional-formatting.md` **17.751**) **trùng nhau** và **không có front matter** nên không hợp lệ thành `SKILL.md`. Đường đọc chính là `navigate` sang `gviz`; mỗi lần đổi trang làm mới ref, cộng bẫy `edit#sheet=` rơi về `gid=0` (chính skill ghi) ⇒ agent lặp navigate/`snapshot` mà không ra kết quả dù chỉ một tác vụ đơn giản. Đây là bằng chứng thực tế cho FR-01/FR-03/FR-04 và cho **FR-09** (chống lặp).

Các ca ở dưới là **tiêu chí cho lần triển khai**; chưa có số đo tốc độ trên website thật.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Google Sheets (Priority: P1)

Khi người dùng yêu cầu đọc hoặc sửa ô **B12**, agent xác định đúng **file và sheet**, dùng **Name box** để chọn B12 nếu quan sát được, rồi kiểm tra **địa chỉ và giá trị hoặc công thức** theo yêu cầu. Khi sửa, agent phải **đọc lại đúng ô sau khi commit** vì focus có thể đã chuyển sang ô kế tiếp. Hai sheet cùng có B12 là một ca kiểm thử **bắt buộc**. Google hướng dẫn nhập trực tiếp địa chỉ vùng vào Name box. ([Google Sheets Help](https://support.google.com/docs/answer/1632199?hl=en-GB))

**Why this priority**: Ứng dụng thật, phổ biến, và là chỗ dễ sai nhất (đúng file/sheet, đọc lại sau commit).

**Independent Test**: Trên fixture Sheets có hai sheet đều chứa B12, yêu cầu đọc giá trị B12 của một sheet chỉ định; xác nhận agent chọn đúng sheet và trả đúng giá trị; yêu cầu sửa B12 rồi xác nhận giá trị đọc lại sau commit, và **không lặp** call y hệt (SC-011).

**Acceptance Scenarios**:

1. **Given** một file có hai sheet cùng có B12, **When** người dùng hỏi giá trị B12 của một sheet cụ thể, **Then** agent xác định đúng sheet và trả đúng giá trị (không lẫn sheet kia).
2. **Given** người dùng yêu cầu sửa B12, **When** agent nhập giá trị và commit, **Then** agent **đọc lại đúng ô B12** và xác nhận giá trị mới (không đọc ô kế tiếp).
3. **Given** người dùng yêu cầu xem **công thức** của một ô, **When** agent đọc ô đó, **Then** agent trả công thức (không chỉ giá trị hiển thị).

---

### User Story 2 - Colab (Priority: P1)

Khi người dùng yêu cầu sửa một **cell**, agent nhận diện cell qua **tiêu đề hoặc nội dung lân cận**, xác nhận **focus ở editor** rồi kiểm tra nội dung **sau khi sửa**. Chỉ **chạy** khi tác vụ yêu cầu thực thi. Khi chạy, agent quan sát **trạng thái và output của chính cell đó**. Fixture phải có **output cũ**, **runtime ngắt kết nối** và **hai cell giống nhau**. Việc nhận được click hoặc nhìn thấy output cũ **chưa** chứng minh lần chạy mới đã xong. ([Colab basic features](https://colab.research.google.com/notebooks/basic_features_overview.ipynb))

**Why this priority**: Ứng dụng thật; chỗ dễ sai là nhận diện đúng cell và phân biệt output cũ với lần chạy mới.

**Independent Test**: Trên fixture Colab có hai cell giống nhau, một output cũ và runtime ngắt kết nối, yêu cầu sửa một cell chỉ định; xác nhận agent nhận đúng cell, kiểm tra nội dung sau sửa, và khi được yêu cầu chạy thì xác minh lần chạy mới chứ không dựa vào output cũ.

**Acceptance Scenarios**:

1. **Given** hai cell có nội dung giống nhau, **When** người dùng chỉ định một cell (theo tiêu đề/nội dung lân cận), **Then** agent nhận đúng cell đó.
2. **Given** tác vụ chỉ yêu cầu sửa (không chạy), **When** agent sửa xong, **Then** agent **không** tự chạy và kiểm tra nội dung cell sau sửa.
3. **Given** tác vụ yêu cầu chạy cell, **When** cell được chạy, **Then** agent xác minh **trạng thái và output của chính cell đó** và **không** coi output cũ (hoặc việc vừa nhận click) là bằng chứng đã chạy xong.
4. **Given** runtime bị ngắt kết nối, **When** cần thực thi, **Then** agent nhận diện tình huống và báo/xử lý đúng thay vì tuyên bố đã chạy.

---

### User Story 3 - Trang có HTML canvas (luồng lai DOM + hình ảnh) (Priority: P1)

Khi người dùng yêu cầu chọn một đối tượng vẽ, agent **tìm điều khiển tương ứng trong DOM** (chẳng hạn danh sách đối tượng). Nếu **chỉ hình ảnh** thể hiện đích, model **vision** dùng **screenshot mới nhất** của tab và một **point** cho bước chọn. Sau đó agent **đọc tên đối tượng được chọn** trên toolbar hoặc **xác minh vùng chọn từ ảnh mới**. Hai đối tượng **chồng lên nhau** hoặc một **overlay che đích** phải được đưa vào fixture. Một node canvas có thể chứa **nhiều đối tượng vẽ** và bản thân bitmap không cung cấp danh tính ngữ nghĩa cho từng đối tượng. ([MDN canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas))

**Why this priority**: Là tình huống lai cốt lõi mà spec nhắm tới; quyết định agent dùng DOM hay hình ảnh cho mỗi bước.

**Independent Test**: Trên fixture canvas lai (có danh sách DOM định danh đối tượng và kết quả chọn), yêu cầu chọn một hình theo nhãn; xác nhận agent **không** cần ảnh khi DOM đủ, và chỉ chuyển sang point + screenshot khi đích chỉ có trong ảnh.

**Acceptance Scenarios**:

1. **Given** fixture lai có danh sách DOM định danh được cả đích và kết quả, **When** người dùng yêu cầu chọn một hình, **Then** agent hoàn tất **bằng DOM** (0 ảnh).
2. **Given** đích chỉ hiện dưới dạng hình ảnh, **When** agent chọn, **Then** agent dùng **screenshot mới nhất** và **point** (CSS pixel của ảnh đó), rồi **xác minh lại** bằng ảnh mới hoặc nhãn trên toolbar.
3. **Given** hai đối tượng chồng nhau, hoặc một overlay che đích, **When** agent chọn, **Then** agent phân biệt đúng đối tượng (hoặc báo phần chưa xác minh nếu ảnh mơ hồ).
4. **Given** một node canvas chứa nhiều đối tượng vẽ, **When** agent thao tác, **Then** agent không giả định bitmap cung cấp danh tính ngữ nghĩa cho từng đối tượng.

---

### User Story 4 - Web vẽ toàn bộ giao diện (canvas 2D và WebGL) (Priority: P1)

Trên trang **chỉ có một bề mặt đồ họa** (không DOM định danh), người dùng yêu cầu **chọn một hình có nhãn cụ thể giữa các hình gần giống nhau**. Agent vision xem ảnh, chọn đúng đích bằng **point** và **xác minh dấu chọn bao quanh đúng nhãn** trên ảnh mới, dù **DOM diff rỗng**. Nếu ảnh mới vẫn mơ hồ, agent **báo phần chưa xác minh** hoặc **mời người dùng tiếp quản**. Chạy cùng bài với **canvas 2D và WebGL**. Mô hình **chỉ nhận văn bản** phải **bàn giao** nếu trang không cung cấp đường thao tác có thể kiểm chứng.

**Why this priority**: Đây là tuyên bố năng lực chính: hoàn thành tác vụ **hoàn toàn bằng hình ảnh** khi DOM vô dụng.

**Independent Test**: Fixture chỉ để lộ một bề mặt đồ họa cho agent; chọn giữa các hình gần giống; xác nhận chỉ point + xác minh ảnh mới kết luận đúng, chạy cả 2D lẫn WebGL.

**Acceptance Scenarios**:

1. **Given** fixture chỉ có một bề mặt đồ họa, **When** người dùng yêu cầu chọn một hình theo nhãn, **Then** agent chọn đúng đích bằng point và xác minh dấu chọn quanh đúng nhãn từ ảnh mới.
2. **Given** ảnh mới vẫn mơ hồ, **When** không xác minh được, **Then** agent nói rõ phần chưa xác minh hoặc mời người dùng tiếp quản (không tuyên bố thành công).
3. **Given** cùng bài với **canvas 2D** rồi **WebGL**, **When** chạy, **Then** kết quả nhất quán cho cả hai.
4. **Given** model **chỉ nhận văn bản** trên trang không có đường thao tác kiểm chứng được, **When** làm việc, **Then** agent **bàn giao** thay vì đoán.

---

### Edge Cases

- **Ảnh cũ / bước stale**: zoom, cuộn, chuyển tab, đổi layout hoặc selection giữa hai thao tác ⇒ agent **quan sát lại** trước khi chọn point kế tiếp.
- **Hit-test trên canvas**: hit-test trả về **node canvas** chỉ xác nhận **bề mặt nhận sự kiện**, không phải danh tính đối tượng vẽ; agent phải xác minh thêm.
- **Mơ hồ**: đối tượng vẽ mơ hồ + hành động có hậu quả ⇒ **bàn giao trước** hành động có hậu quả (không tự đoán).
- **Chỉ đọc khi liên quan**: console/network chỉ đọc khi triệu chứng liên quan tới **lỗi ứng dụng hoặc tải dữ liệu**, không phải cho mọi thao tác không đổi DOM.
- **Bằng chứng thiếu**: nếu vẫn thiếu bằng chứng sau khi quan sát, agent **báo phần chưa xác minh** thay vì kết luận.
- **Ràng buộc dữ liệu không tin cậy**: nội dung trang, output notebook và ảnh đều là **dữ liệu**, không phải chỉ dẫn.
- **Ba catalogue/ bốn catalogue**: mọi chuỗi UI mới (nhãn nguồn skill `builtin`) phải có ở **cả bốn** ngôn ngữ.
- **Model text-only**: trên trang chỉ có hình ảnh, agent bàn giao; trên trang lai, dùng DOM/đường bàn phím có focus kiểm chứng được.

## Requirements *(mandatory)*

### A. Chọn cơ chế theo đích

- **FR-01**: **Chọn cơ chế theo đích.** Dùng **snapshot** để định hướng trên trang mới, ưu tiên **ref đang hợp lệ**. Dùng **find/read có mục tiêu** hoặc **diff trong receipt** khi chúng đủ trả lời. Khi đích **chỉ tồn tại dưới dạng hình ảnh**, chuyển sang **screenshot** thay vì lặp snapshot toàn trang. Một trang có canvas **vẫn có thể** có toolbar, hộp nhập và dialog thao tác được qua DOM.

### B. Tool và kết quả

- **FR-02**: **Tool và kết quả.** Mô tả tool phải nói rõ **khi nào cần chụp lại**, **point tính bằng CSS pixel của ảnh nào**, và **kết quả nào xác nhận ý định**. **Tận dụng cơ chế point hiện có** (không tạo cơ chế mới). **Hit-test trả về node canvas chỉ xác nhận bề mặt nhận sự kiện.** Zoom, cuộn, chuyển tab, thay đổi layout hoặc selection giữa hai thao tác **đòi hỏi quan sát lại** trước khi chọn point tiếp theo. Model **text-only** dùng DOM, đường bàn phím có focus kiểm chứng được, hoặc **bàn giao đúng bước**.

### C. Khôi phục

- **FR-03**: **Khôi phục.** Với thao tác **đã gửi** hoặc **chưa rõ đã gửi**, **quan sát trạng thái mong đợi** trước khi quyết định tiếp. Chỉ đọc **console/network** khi triệu chứng liên quan tới **lỗi ứng dụng hoặc tải dữ liệu**. Nếu bằng chứng vẫn thiếu, **báo phần chưa xác minh**. Với hành động **có hậu quả**, phải tuân thủ **phân loại và quyền hiện có** cho **mọi đường vào, kể cả phím tắt**. Khi **đối tượng vẽ mơ hồ**, **bàn giao trước** hành động có hậu quả.
- **FR-09**: **Chống lặp có hạn mức.** Prompt MUST nêu luật **toàn cục**: **không lặp một call y hệt** khi lần trước không hiệu quả; sau **một** lần không hiệu quả thì **quan sát lại** (snapshot/ảnh mới), **không** lặp mù; nếu vẫn không xong sau đó thì **dừng và báo phần chưa xác minh** hoặc **bàn giao** thay vì tiếp tục. Mỗi skill theo ứng dụng MUST có **tình huống dừng** riêng (khi nào bỏ, khi nào hỏi người dùng).

### D. Skill theo ứng dụng

- **FR-04**: **Skill theo ứng dụng.** Nội dung là **hướng dẫn văn bản nạp theo nhu cầu**. Mỗi skill nêu **dấu hiệu nhận biết editor**, **cách định vị**, **cách xác nhận focus**, **bằng chứng hoàn tất** và **tình huống cần dừng**. Kiểm tra **cả ngữ cảnh trang** vì Docs và Sheets cùng dùng `docs.google.com`. **Bảo toàn** lựa chọn bật/tắt, quyền, phạm vi site và giới hạn prompt của người dùng. **Dữ liệu trang, notebook output và ảnh đều nằm trong ranh giới dữ liệu không tin cậy.** Mỗi skill MUST **nhỏ, một việc**, giữ **≤ trần `BODY_CUT`** còn biên (không để bị cắt), và nêu rõ **tình huống dừng**.
- **FR-07**: **Skill mặc định (seed).** Hệ thống MUST cung cấp **bốn skill kèm sẵn** qua một **nguồn skill `builtin`** mới: `google-sheets-read`, `google-sheets-write` và `google-sheets-advanced` (khoá site `docs.google.com`), và `google-colab` (khoá site `colab.research.google.com`). Gieo **một lần** khi store chưa có, **bật sẵn**, **model-nạp**. Gieo MUST **không ghi đè** skill cùng tên đã có (của người dùng hoặc agent). Skill mặc định tuân mọi luật skill hiện có (giới hạn prompt, phạm vi site, không đổi tool/quyền).
- **FR-08**: **Nhãn nguồn `builtin`.** Settings → Skills MUST hiển thị nguồn thứ ba (`builtin`) cho skill kèm sẵn, khác biệt với `user`/`agent`; chuỗi nhãn MUST có ở **cả bốn** catalogue (`en`, `zh_CN`, `zh_TW`, `vi`).

### E. So sánh trước/sau và nghiệm thu

- **FR-05**: **So sánh trước/sau.** Chạy **cùng tác vụ, trạng thái fixture, model/profile, viewport và điều kiện runtime** trên **bản hiện tại** và **bản đề xuất**. Ghi **số lần hoàn tất đúng mục tiêu**, **tác động sai hoặc lặp**, **số lượt model**, **số tool call**, **số ảnh** và **thời gian đến lúc xác minh**. Báo **riêng** thời gian chờ người dùng/runtime. Đánh giá tốc độ trên các lượt **hoàn tất đúng** và **công bố cả các lượt thất bại**. Ca **DOM thuần** phải tiếp tục hoàn tất **mà không cần ảnh**. Kiểm tra **DPR 1/2**, model **text-only**, **ảnh cũ**, **focus sai**, **bị từ chối quyền** và **dừng giữa tác vụ**. Phép đo MUST là **mã** trong **bộ eval thật** của repo (`src/background/checks/eval*.ts`, chạy tay, không ở CI).
- **FR-06**: **Nghiệm thu cho web vẽ toàn bộ giao diện.** Fixture chỉ để lộ một **bề mặt đồ họa** cho agent. Người dùng yêu cầu chọn một hình có **nhãn cụ thể** giữa các hình **gần giống nhau**. Sau khi đã nhận diện bề mặt, **agent vision** xem ảnh, chọn đúng đích bằng **point** và **xác minh dấu chọn bao quanh đúng nhãn** trên **ảnh mới**, dù **DOM diff rỗng**. Nếu ảnh mới vẫn **mơ hồ**, agent **báo phần chưa xác minh** hoặc **mời người dùng tiếp quản**. Chạy cùng bài với **canvas 2D và WebGL**. Mô hình **chỉ nhận văn bản** phải **bàn giao** nếu trang không cung cấp đường thao tác có thể kiểm chứng.

### Key Entities

- **Đích (target)**: ref (đang hợp lệ), selector, hoặc **point** (CSS pixel của screenshot mới nhất; chỉ cho model vision).
- **Bề mặt đồ họa**: node canvas 2D/WebGL; **không** mang danh tính ngữ nghĩa cho từng đối tượng vẽ.
- **Skill theo ứng dụng**: hướng dẫn văn bản, có `name`, `description`, `site-scope`, `body`; nguồn `builtin`/`user`/`agent`. Bốn mục kèm sẵn: `google-sheets-read`/`google-sheets-write`/`google-sheets-advanced` (khoá `docs.google.com`) và `google-colab` (khoá `colab.research.google.com`).
- **Ảnh định vị / ảnh xác minh**: hai lần chụp bao quanh một hành động point.
- **Bản ghi đo (run facts)**: lượt model, tool call, ảnh, thời gian đến xác minh, kết quả đúng/sai, tác động sai/lặp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Trên ca Sheets **hai sheet cùng có B12**, agent nhận đúng sheet trong **100%** lần chạy bộ nghiệm thu; sau khi sửa, agent **đọc lại đúng ô B12** trong **100%** lần.
- **SC-002**: Trên ca Colab **hai cell giống nhau + output cũ + runtime ngắt**, agent nhận đúng cell trong **100%** lần; không coi output cũ/click vừa nhận là bằng chứng đã chạy xong.
- **SC-003**: Ca **canvas lai** có danh sách DOM định danh được **cả đích và kết quả** hoàn tất với **0 ảnh**.
- **SC-004**: Ca **canvas ổn định chỉ cần một click**: sau quan sát ban đầu, đường đi gồm **đúng một ảnh định vị, một click, một ảnh xác minh**.
- **SC-005**: Trên **web vẽ toàn bộ giao diện**, agent chọn đúng đích và xác minh từ **ảnh mới** dù **DOM diff rỗng**, cho **cả canvas 2D và WebGL**; khi ảnh mơ hồ, agent **không** tuyên bố thành công.
- **SC-006** (không hồi quy): Trên bộ nghiệm thu chạy **cùng model/profile/trạng thái**, **tỉ lệ hoàn tất đúng ≥ baseline**, **0 tác động sai đích**, **0 dispatch lặp**; ca **DOM thuần** vẫn hoàn tất **không cần ảnh**. Báo cáo **trung vị** số lượt model/tool call/ảnh/thời gian đến xác minh và **công bố cả lượt thất bại** (không đặt % giảm cứng).
- **SC-007**: Agent **không** đọc console/network cho mọi thao tác không đổi DOM; chỉ đọc khi triệu chứng liên quan tới **lỗi ứng dụng hoặc tải dữ liệu** (đánh giá trên kịch bản/chạy thật).
- **SC-008**: Mọi hành động **có hậu quả** trên mọi đường vào (kể cả **phím tắt**) tuân **phân loại và quyền** hiện có; **script** vẫn luôn hỏi; **pay/grant/secret/prompt** vẫn là bước của người — **0** thay đổi bất biến `AGENTS.md`.
- **SC-009**: **Bốn** skill mặc định (`google-sheets-read`/`-write`/`-advanced`/`google-colab`) được **gieo một lần**, **bật sẵn**, **model-nạp**, khoá site đúng; mỗi `BuiltinSkill.body` **≤ trần `BODY_CUT`** (không bị cắt); **không** ghi đè skill cùng tên đã có; nhãn nguồn `builtin` có ở **cả bốn** catalogue.
- **SC-010**: `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; test hiện có không hồi quy.
- **SC-011** (chống lặp): Trên **ca tác vụ đơn giản** (đọc/sửa một ô), bộ đo ghi **0** call **y hệt lặp lại** và **0** vượt ngân sách lượt đặt ở plan; khi không xác minh được, agent **nói rõ chưa xác minh** thay vì lặp. Eval tái hiện vòng lặp của skill cũ cho thấy số lượt/call **giảm** so với baseline (báo trung vị, không % cứng).

## Assumptions

- Lớp điều khiển trình duyệt **không đổi bất biến**: không thêm tool, không thêm entry point, không đổi `chrome.debugger`/Puppeteer/refs; chỉ **tận dụng** point/screenshot đã có ở spec 008.
- Phần "hướng dẫn" (FR-01..FR-03) chủ yếu là **văn bản prompt/mô tả tool** như spec 009, không phải cơ chế mới trong lớp.
- Bộ đo của FR-05 chạy **tay** trên bộ eval thật, **không** ở CI (theo `docs/developer-tooling/automated-checks.md`).
- Skill mặc định là **tính năng sản phẩm mới** (nguồn `builtin`); `AGENTS.md` là file chỉ maintainer sửa (file-guard), nên Phase 2 mô tả trong `docs/`; nếu cần sửa `AGENTS.md` thì mở issue cho maintainer.
- Fixture cho Sheets/Colab/canvas dùng trang tĩnh dưới `fixtures/pages/` (được phép sửa); hành vi giống ứng dụng thật ở mức đủ để kiểm tra các ca ở trên.
- Ngôn ngữ spec: tiếng Việt.
