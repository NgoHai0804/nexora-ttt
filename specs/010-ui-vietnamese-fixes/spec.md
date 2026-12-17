# Feature Specification: Tiếng Việt, cỡ chữ, và sửa lỗi giao diện panel/cài đặt

**Feature Branch**: `010-ui-vietnamese-fixes`

**Created**: 2026-12-17

**Status**: Draft

**Input**: Yêu cầu người dùng gộp vào **một spec**: thêm tiếng Việt và chỉnh cỡ chữ; sửa lỗi tab làm việc (nhớ đúng tab cuối); sửa lỗi danh sách model ở Cài đặt không mở khi dùng chế độ tự thêm (custom); sửa lỗi chụp màn hình báo sai khi đổi tab và gửi ảnh ngay khi chụp; sửa lỗi không bật/tắt được trang theo dõi khi chưa có tin nhắn; thêm component Dropdown và ComboBox dùng chung.

**Phụ thuộc**: `specs/003-all-tabs-single-chat` (một panel điều khiển mọi tab), `specs/009-agent-tool-guidance` (một số chuỗi UI đã có). Độc lập về kỹ thuật; không chờ spec nào.

## Clarifications

### Session 2026-12-17

- Q: "Lỗi web working, phải lưu lại đúng web đã working cuối cùng để tránh switch nhiều" — sửa theo hướng nào? → A: **Nhớ tab làm việc cuối, giữ auto-switch**. Vẫn theo agent sang tab mới, nhưng nhớ tab cuối (kể cả qua worker restart) nên không switch lặp khi vẫn ở cùng tab. (Không tắt auto-switch mặc định; không giới hạn cứng mỗi tab một lần trong phiên.)
- Q: "mặc định nhỏ đi 1 tí so với hiện tại" hiểu thế nào? → A: **Nhỏ đúng một bậc** trong dải bậc rời rạc; mặc định là bậc ngay dưới cỡ hiện tại.
- Q: Thêm tiếng Việt gồm những đâu? → A: **Cả UI lẫn ngôn ngữ trả lời** — thêm `vi` cho giao diện và thêm "Vietnamese" vào danh sách ngôn ngữ trả lời cố định.
- Q: Sau khi chụp ảnh? → A: **Ảnh thành chip đính kèm, không tự gửi**; người dùng gõ thêm lời nhắn rồi tự bấm Gửi.
- Q: "Không mở list model … chế độ tự custom" — chỗ nào lỗi? → A: **Cả hai chỗ** — control chọn model mặc định và ô thêm model (combo) đều phải mở/liệt kê được, kể cả provider tự thêm (custom).
- Q: "Chụp màn hình báo 'This page does not allow…' khi đổi tab" — do đâu? → A: **Cả hai** — vừa nhắm sai tab (tab gắn cứng lúc panel tải), vừa để thông báo lỗi cũ dính lại; sửa cả hai.

Kết quả làm rõ **khớp** với các FR/SC đã viết; không có mâu thuẫn, `unresolved_clarifications: 0`.

## Bối cảnh

Bảy yêu cầu rời, đều nằm ở **lớp giao diện** của extension (side panel, trang Cài đặt, catalogue ngôn ngữ), **không** chạm `src/browser-control/**`, không thêm tool, không đổi quyền, không đổi bất biến trong `AGENTS.md`. Gom vào một spec vì chúng chia sẻ cùng các component và cùng các màn hình.

Hiện trạng đo được (không suy đoán):

- **Ngôn ngữ**: ba catalogue `src/ui/locales/{en,zh_CN,zh_TW}.json`; runtime `src/ui/i18n.ts` (`LOADERS`, `resolveLanguage`, `browserLanguage`) và danh sách tên `src/ui/language.tsx` (`LANGUAGE_NAMES`, `RESPONSE_LANGUAGES`) chỉ có `en`/`zh_CN`/`zh_TW`. Kiểu `UiLanguage` ở `src/store/settings.ts` cũng chỉ ba giá trị. Phông Inter đã bao dấu tiếng Việt (`src/ui/index.css`).
- **Cỡ chữ**: base là `text-sm` (`src/ui/index.css:88`), không có cài đặt cỡ chữ nào.
- **Tab làm việc**: `RunManager.#follow` (`src/extension/run-manager.ts:216`) nhớ `#lastFollow` để auto-switch chỉ chạy khi agent đổi tab; giá trị này **chỉ trong bộ nhớ worker** và **reset khi worker khởi động lại**; panel hiển thị `actingTabId` (`src/side-panel/state.ts:34`).
- **Cài đặt – danh sách model**: model mặc định dùng `<select>` gốc (`src/options/ProvidersSection.tsx:165`); thêm model dùng `<datalist>` gốc (`:628`). Cả hai là control của trình duyệt.
- **Chụp màn hình**: lệnh gửi `tabId: client.tabId` — tab của panel, **cố định lúc panel tải** (`src/side-panel/client.ts:71`); `#screenshotTab` (`src/extension/run-manager.ts:1177`) inject vùng chọn và báo lỗi qua `journal.direct(..., 'error')`, lỗi này nằm ở `state.error` và **không tự xoá**; ảnh chụp xong được gửi **ngay** (Composer `useEffect` theo `shot`, `src/side-panel/Composer.tsx:423`).
- **Bật/tắt trang theo dõi khi chưa có hội thoại**: `ControlledPages` chỉ nhận `onExclude`/`onInclude` khi có `state.conversationId` (`src/side-panel/App.tsx:588`), nên **chưa chat thì nút bật/tắt bị ẩn**.
- **Component dùng chung**: `src/ui/mode-menu.tsx`, `src/side-panel/ModelMenu.tsx`, và `ChoiceMenu` trong `ProvidersSection.tsx` **lặp lại** cùng một kiểu menu (mở/đóng, điều hướng phím, `role="menu"`/`menuitemradio`); `src/ui/kit` chưa có Dropdown/ComboBox.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tiếng Việt và cỡ chữ (Priority: P1)

Người dùng muốn giao diện tiếng Việt và muốn chữ to/nhỏ vừa ý. Chọn **Tiếng Việt** ở Cài đặt → Ngôn ngữ thì toàn bộ panel và trang Cài đặt hiển thị tiếng Việt (không cần tải lại). Một điều khiển **cỡ chữ** (tăng/giảm) đổi cỡ chữ của toàn bộ giao diện; mặc định nhỏ hơn hiện tại **một bậc**.

**Why this priority**: Là yêu cầu người dùng nêu đầu tiên; tiếng Việt là tính năng người dùng cuối thấy ngay.

**Independent Test**: Đổi UI language sang Tiếng Việt và xác nhận các chuỗi ở panel và Cài đặt đổi ngôn ngữ tức thì; đổi cỡ chữ và xác nhận chữ to/nhỏ rõ rệt và giữ nguyên sau khi mở lại.

**Acceptance Scenarios**:

1. **Given** Cài đặt → Ngôn ngữ, **When** chọn "Tiếng Việt", **Then** mọi chuỗi giao diện hiển thị tiếng Việt, không cần tải lại; `lang` của tài liệu là tiếng Việt.
2. **Given** ngôn ngữ "auto", **When** trình duyệt đặt tiếng Việt, **Then** giao diện chọn tiếng Việt.
3. **Given** một catalogue thiếu hoặc thừa khoá so với tiếng Anh, **When** chạy kiểm tra catalogue, **Then** bị báo lỗi (giữ nguyên luật hiện có).
4. **Given** cỡ chữ mặc định, **When** so với bản hiện tại, **Then** nhỏ hơn đúng một bậc; **When** bấm tăng/giảm, **Then** cỡ chữ đổi một bậc và được lưu lại.
5. **Given** cỡ chữ đã đổi, **When** mở lại panel và trang Cài đặt, **Then** cỡ chữ giữ nguyên.

---

### User Story 2 - Chụp màn hình đúng tab, không gửi ngay (Priority: P1)

Người dùng bấm "Chụp màn hình của tab này". Nếu tab hiện tại là trang bình thường, vùng chọn xuất hiện; chụp xong, ảnh trở thành **một tệp đính kèm** trong ô soạn thảo để người dùng **gõ thêm lời nhắn rồi tự bấm Gửi**. Nếu tab không cho chọn vùng (ví dụ trang `chrome://` hoặc trang Chrome cấm), thông báo chỉ đúng tab **đang xem**, và **không dính lại** khi người dùng đổi sang tab khác rồi thử lại.

**Why this priority**: Chụp ảnh là luồng dùng hằng ngày; lỗi báo sai và gửi ngay làm hỏng luồng.

**Independent Test**: Ở một tab thường, chụp ảnh, xác nhận ảnh vào ô đính kèm và **không** tự gửi; gõ thêm chữ rồi Gửi, xác nhận tin nhắn mang ảnh kèm đúng chữ. Đổi sang tab thường khác và chụp, xác nhận không còn thông báo cũ.

**Acceptance Scenarios**:

1. **Given** tab hiện tại là trang bình thường, **When** bấm chụp, **Then** vùng chọn hiện ra và chụp được.
2. **Given** đã chụp xong, **When** ảnh về, **Then** ảnh là một chip đính kèm và **không** có tin nhắn nào bị gửi đi.
3. **Given** ảnh đang chờ, **When** người dùng gõ chữ rồi bấm Gửi, **Then** tin nhắn gồm cả chữ lẫn ảnh.
4. **Given** tab hiện tại không cho chọn vùng, **When** bấm chụp, **Then** thông báo nói rõ tab này không chụp được.
5. **Given** một lần chụp đã báo lỗi, **When** người dùng đổi sang **tab bình thường khác** và bấm chụp, **Then** không còn thấy thông báo lỗi cũ; nếu tab mới chụp được thì vùng chọn hiện ra.
6. **Given** lệnh chụp, **When** gửi đi, **Then** nó nhắm **tab đang xem hiện tại**, không phải tab đã gắn cứng lúc panel tải.

---

### User Story 3 - Bật/tắt trang theo dõi khi chưa có tin nhắn (Priority: P1)

Khi panel mới mở và **chưa có tin nhắn nào**, người dùng vẫn muốn quyết định **trang nào agent được xem**: loại một trang ra (mắt tắt) hoặc lấy lại (mắt mở). Hiện tại các nút này bị ẩn cho tới khi có hội thoại.

**Why this priority**: Người dùng cần đặt phạm vi trước khi giao việc; không có nó thì họ phải nhắn một câu vô nghĩa trước.

**Independent Test**: Mở panel ở một cửa sổ có nhiều tab, chưa chat; xác nhận loại/lấy lại được một trang và số trang được theo dõi đổi tương ứng.

**Acceptance Scenarios**:

1. **Given** chưa có hội thoại, **When** mở khung "Các trang", **Then** nút loại/lấy lại hiện và hoạt động.
2. **Given** một trang đã bị loại, **When** mở lại panel, **Then** trạng thái loại được giữ.
3. **Given** một hội thoại đã bắt đầu, **When** loại/lấy lại một trang, **Then** hành vi như hiện tại (không đổi).

---

### User Story 4 - Nhớ đúng tab đang làm việc (Priority: P1)

Khi agent làm việc qua nhiều tab, panel/trình duyệt phải **nhớ tab agent đang làm việc** và **chỉ đổi khi tab đó thực sự đổi** — không nhảy qua lại nhiều lần. Sau khi một phiên chạy kết thúc và phiên mới bắt đầu, tab làm việc cuối cùng vẫn được nhớ và **không** khiến trình duyệt switch lại từ đầu.

**Why this priority**: Switch nhiều lần làm người dùng mất ngữ cảnh và giật mắt; là lỗi người dùng nêu rõ.

**Independent Test**: Cho agent thao tác liên tiếp trên cùng một tab; xác nhận chỉ **một** lần chuyển tới tab đó. Cho agent chuyển sang tab khác rồi quay lại tab cũ; xác nhận đổi đúng theo tab hiện hành, không lặp vô ích. Khởi động lại worker rồi chạy lại; xác nhận tab làm việc cuối vẫn được nhớ.

**Acceptance Scenarios**:

1. **Given** agent đang làm ở tab A, **When** các thao tác kế tiếp vẫn ở tab A, **Then** không có lần switch nào thêm.
2. **Given** agent chuyển sang tab B, **When** nó thao tác, **Then** panel đổi tới B đúng một lần.
3. **Given** phiên trước làm ở tab B, **When** một phiên mới bắt đầu, **Then** tab làm việc cuối (B) được nhớ và dùng làm mốc, không quét lại từ đầu.
4. **Given** một lần chụp/định vị ảnh hưởng tới tab làm việc, **When** đổi tab, **Then** không tạo cảm giác switch liên tục.

---

### User Story 5 - Danh sách model ở Cài đặt mở được ở chế độ tự thêm (Priority: P2)

Ở Cài đặt, người dùng tự thêm một provider (custom/OpenAI-compatible) và có **năm model** trong đó. Control chọn **model mặc định** phải **mở ra và liệt kê đủ** các model đã cấu hình, và ô **thêm model** phải hiện danh sách model đã liệt kê để chọn — hiện tại control gốc của trình duyệt có khi không mở.

**Why this priority**: Là lỗi chặn cấu hình; nhưng ảnh hưởng chỉ ở trang Cài đặt nên xếp sau các lỗi ở panel.

**Independent Test**: Thêm một provider custom với năm model; mở control model mặc định: danh sách hiện đủ năm; mở ô thêm model: combo hiện các model đã liệt kê.

**Acceptance Scenarios**:

1. **Given** có provider custom với năm model, **When** mở control chọn model mặc định, **Then** danh sách mở ra và có đủ năm model, kèm provider của chúng.
2. **Given** đã liệt kê model của provider, **When** mở ô thêm model, **Then** combo hiện các model để chọn.
3. **Given** một danh sách mở ra, **When** dùng phím mũi tên / Escape / Tab, **Then** hành vi giống các menu hiện có (mũi tên di chuyển, Escape đóng, Tab rời).
4. **Given** chọn một model, **When** chọn xong, **Then** giá trị được lưu và control hiển thị đúng model.

---

### User Story 6 - Component Dropdown và ComboBox dùng chung (Priority: P2)

Đội phát triển/thu gọn mã: thêm hai component dùng chung **Dropdown** (chọn một giá trị từ danh sách) và **ComboBox** (chọn từ danh sách **kèm** gõ lọc/tự do). Các chỗ đang dùng menu/select/datalist tự viết hoặc gốc của trình duyệt **kế thừa** hai component này, để mở/đóng và điều hướng phím nhất quán.

**Why this priority**: Là vệ sinh mã và nền tảng cho US5; không phải giá trị người dùng trực tiếp nên xếp sau.

**Independent Test**: Mỗi chỗ dùng menu/select được chuyển sang Dropdown/ComboBox; các test UI hiện có (mode menu, model picker, ChoiceMenu, chọn model mặc định) vẫn đạt.

**Acceptance Scenarios**:

1. **Given** component Dropdown, **When** dùng ở chế độ màu sáng/tối và ở panel hẹp, **Then** mở được, không tràn, giữ điều hướng phím.
2. **Given** component ComboBox, **When** gõ chữ, **Then** lọc danh sách; **When** chọn, **Then** phát giá trị.
3. **Given** các menu hiện có (ModeMenu, ModelMenu, ChoiceMenu, model mặc định), **When** được kế thừa hai component, **Then** hành vi người dùng không đổi (a11y `role`, phím, đóng khi bấm ngoài).

---

### Edge Cases

- **Tiếng Việt**: catalogue `vi` phải có **đủ mọi khoá** của `en` và **không thừa khoá** (luật `catalogues.test.ts`); giữ đúng placeholder `{...}`. Chuỗi giống hệt tiếng Anh phải nằm trong danh sách `SAME_IN_EVERY_LANGUAGE` nếu đúng là giống (tên sản phẩm, phím tắt).
- **Cỡ chữ**: phải áp dụng cho cả panel lẫn trang Cài đặt/welcome/permission; cỡ nhỏ nhất vẫn đủ đọc (không dưới một ngưỡng hợp lý); cỡ lớn nhất không phá layout; khi đổi cỡ, không cần tải lại.
- **Chụp ảnh**: tab đang là trang agent đang chạy thì vẫn báo như hiện tại và không chụp; đổi tab trong lúc vùng chọn đang mở; huỷ vùng chọn (Esc) thì không có gì được gửi; ảnh chờ trong ô soạn thảo chung với tệp khác và chịu chung giới hạn số tệp.
- **Nhớ tab làm việc**: worker khởi động lại; đóng tab làm việc cuối (thì quên nó, không lỗi); người dùng tắt auto-switch (thì nhớ tab nhưng **không** switch).
- **Cài đặt – danh sách model**: provider **không** cần key (Ollama/LM Studio) và provider custom đều phải liệt kê được; không có model nào thì control cho biết chưa có model; model bị đánh dấu "no tool calling" không xuất hiện trong danh sách chọn làm mặc định (như hiện tại).
- **Bật/tắt khi chưa chat**: loại **tất cả** tab thì khung cho biết không còn trang nào; trạng thái loại trước khi có hội thoại phải được áp dụng cho hội thoại đầu tiên.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Giao diện MUST có **tiếng Việt** (`vi`) như một ngôn ngữ UI đầy đủ, cạnh `en`/`zh_CN`/`zh_TW`, chọn được ở Cài đặt → Ngôn ngữ và đổi tức thì không cần tải lại.
- **FR-002**: Khi đặt "auto", giao diện MUST chọn tiếng Việt nếu trình duyệt/người dùng đặt tiếng Việt.
- **FR-003**: Catalogue `vi` MUST có **đủ mọi khoá** của `en`, **không thừa khoá**, và giữ đúng mọi placeholder; luật kiểm tra catalogue hiện có áp dụng cho cả `vi`.
- **FR-004**: Giao diện MUST cho phép **chọn ngôn ngữ trả lời** là tiếng Việt (thêm vào danh sách ngôn ngữ trả lời cố định), song song với "auto".
- **FR-005**: MUST có một cài đặt **cỡ chữ** cho giao diện, **tăng và giảm** được theo **các bậc rời rạc**.
- **FR-006**: Cỡ chữ **mặc định** MUST nhỏ hơn cỡ hiện tại **một bậc**; cỡ chữ MUST được **lưu lại** và áp dụng cho mọi bề mặt của extension (panel, Cài đặt, welcome, permission).
- **FR-007**: Đổi cỡ chữ MUST có hiệu lực **ngay** (không cần tải lại) và MUST NOT phá vỡ bố cục (không cắt chữ, không tràn khỏi khung).
- **FR-008**: Lệnh "chụp màn hình của tab này" MUST nhắm **tab đang xem hiện tại**, không nhắm một tab đã gắn cứng lúc panel tải.
- **FR-009**: Khi một lần chụp **thất bại**, thông báo MUST nói rõ tab đang xem không chụp được, và thông báo MUST NOT dính lại sau khi người dùng đổi sang tab khác và thử lại.
- **FR-010**: Khi chụp **thành công**, ảnh MUST trở thành **một tệp đính kèm** cho tin nhắn kế tiếp và MUST NOT được **gửi tự động**.
- **FR-011**: Người dùng MUST có thể **gõ thêm lời nhắn** cùng ảnh chụp, rồi **tự bấm Gửi** để gửi cả hai trong một tin nhắn.
- **FR-012**: Khi **chưa có tin nhắn/hội thoại**, người dùng MUST vẫn **loại một trang khỏi** và **lấy lại một trang vào** phạm vi theo dõi; trạng thái này MUST được giữ và áp dụng cho hội thoại đầu tiên.
- **FR-013**: Hệ thống MUST **nhớ tab agent đang làm việc** và chỉ **đổi tab/khung nhìn khi tab làm việc thực sự đổi** (không switch lặp lại).
- **FR-014**: Tab làm việc cuối cùng MUST được nhớ **qua một lần worker khởi động lại** và dùng làm mốc cho phiên kế tiếp; nếu tab đó đã đóng thì không lỗi (bỏ qua mốc cũ).
- **FR-015**: Việc nhớ tab làm việc MUST NOT tự bật auto-switch khi người dùng đã tắt nó.
- **FR-016**: Ở Cài đặt, control chọn **model mặc định** MUST mở ra và liệt kê **đủ** các model đã cấu hình (kể cả provider tự thêm/custom), với control của chính extension (không dựa vào dropdown gốc của trình duyệt).
- **FR-017**: Ở Cài đặt, ô **thêm model** MUST dùng một combo của chính extension hiện được danh sách model đã liệt kê để chọn.
- **FR-018**: Các control Dropdown/ComboBox MUST giữ hành vi truy cập hiện có: `role` phù hợp, mũi tên di chuyển, Escape đóng, Tab rời, đóng khi bấm ngoài.
- **FR-019**: MUST có hai component dùng chung **Dropdown** và **ComboBox** trong `src/ui/kit`, và các menu/select hiện có (ModeMenu, ModelMenu dạng menu, ChoiceMenu, chọn model mặc định, ô thêm model) **kế thừa** chúng; hành vi người dùng của các chỗ này **không đổi**.
- **FR-020**: Mọi chuỗi UI mới (nhãn cỡ chữ, thông báo cải thiện, nhãn component) MUST có ở **cả bốn** catalogue `en`/`zh_CN`/`zh_TW`/`vi`.

### Key Entities

- **Catalogue ngôn ngữ (`vi`)**: tệp JSON đủ khoá như `en`, tên ngôn ngữ "Tiếng Việt", thêm vào runtime nạp ngôn ngữ.
- **Cỡ chữ giao diện**: một bậc rời rạc trong cài đặt, có mặc định (thấp hơn hiện tại một bậc), lưu bền.
- **Tab làm việc**: tab agent đang/last tác động; nguồn cho khung "Các trang" và cho auto-switch; được nhớ bền qua worker restart.
- **Ảnh chụp chờ gửi**: một tệp đính kèm trong ô soạn thảo, chờ người dùng thêm chữ rồi gửi.
- **Component dùng chung**: **Dropdown** (chọn một giá trị) và **ComboBox** (chọn kèm gõ lọc/tự do), nguồn chung cho các menu/select hiện có.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Có `vi.json` với **100%** khoá của `en` (0 thiếu, 0 thừa, 0 sai placeholder) — kiểm bằng test catalogue hiện có, mở rộng cho `vi`.
- **SC-002**: Ở mọi bề mặt giao diện (panel, Cài đặt, welcome, permission), chọn Tiếng Việt hiển thị tiếng Việt **100%** chuỗi; `document.documentElement.lang` đặt đúng.
- **SC-003**: Cỡ chữ mặc định sau thay đổi nhỏ hơn cỡ trước thay đổi **đúng một bậc**; tăng/giảm mỗi lần đúng một bậc; giá trị giữ nguyên sau khi đóng/mở lại.
- **SC-004**: Ở tab bình thường, **100%** lần bấm chụp đưa ảnh vào ô đính kèm và **0** lần tự gửi; gõ chữ + Gửi cho ra một tin nhắn có ảnh (**100%** trường hợp kiểm thử).
- **SC-005**: Sau khi một lần chụp báo lỗi ở tab không chụp được, đổi sang **tab bình thường** và bấm chụp lại: **0** lần còn thấy thông báo lỗi cũ trong một bộ kịch bản.
- **SC-006**: Cho agent làm việc liên tiếp trên cùng một tab: **đúng 1** lần switch tới tab đó; qua một lần worker restart, tab làm việc cuối vẫn được nhớ.
- **SC-007**: Ở Cài đặt, với provider custom có **5 model**, control model mặc định mở và liệt kê **đủ 5**; combo thêm model hiện danh sách — trong **100%** trường hợp kiểm thử.
- **SC-008**: `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; các test UI hiện có (`kit.test.tsx`, `controlled-pages.test.tsx`, `catalogues.test.ts`, test model picker) vẫn đạt và được bổ sung cho `vi`, cỡ chữ, chụp ảnh, và Dropdown/ComboBox.
- **SC-009**: Không thay đổi `src/browser-control/**`, không thêm tool, không đổi schema/định dạng dữ liệu lưu, không đổi quyền trong manifest.

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

- **Ngôn ngữ**: `src/ui/locales/vi.json` (mới), `src/ui/i18n.ts` (`Language`, `LOADERS`, `resolveLanguage`, `browserLanguage`), `src/ui/language.tsx` (`LANGUAGE_NAMES`, `RESPONSE_LANGUAGES`), `src/store/settings.ts` (`UiLanguage`), `src/ui/__tests__/catalogues.test.ts`.
- **Cỡ chữ**: `src/store/settings.ts` (một trường cỡ chữ + mặc định), `src/options/GeneralSection.tsx` (điều khiển tăng/giảm), `src/ui/index.css` và/hoặc một cơ chế áp cỡ ở gốc, vài điểm ngay khi tải (như theme hiện có).
- **Chụp màn hình**: `src/side-panel/Composer.tsx` (bỏ tự gửi, dùng chip đính kèm), `src/side-panel/App.tsx` (`onScreenshot` gửi tab đang xem), `src/side-panel/client.ts`/`state.ts` (xoá lỗi cũ, không dính), `src/extension/run-manager.ts` (`#screenshotTab`).
- **Bật/tắt khi chưa chat**: `src/side-panel/App.tsx` (luôn truyền `onExclude`/`onInclude`), `src/side-panel/ControlledPages.tsx`; phía worker: `ControlScope`/`RunManager` cho trạng thái loại trước hội thoại.
- **Nhớ tab làm việc**: `src/extension/run-manager.ts` (`#lastFollow`, `#follow`), có thể lưu vào `chrome.storage.session`/cài đặt; `src/side-panel/state.ts` (`actingTabId`).
- **Cài đặt – model**: `src/options/ProvidersSection.tsx` (thay `<select>`/`<datalist>` gốc).
- **Component dùng chung**: `src/ui/kit/Dropdown.tsx`, `src/ui/kit/ComboBox.tsx` (mới), `src/ui/kit/index.ts`, và chuyển `src/ui/mode-menu.tsx`, `src/side-panel/ModelMenu.tsx`, `ChoiceMenu` trong `ProvidersSection.tsx`, và control model mặc định.
- **Docs**: cập nhật trang mô tả panel/cài đặt nếu có nói tới ngôn ngữ hoặc cỡ chữ.

## Đề xuất cập nhật `AGENTS.md`

Không đổi ràng buộc cố định. Ba UI language hiện tại (`English`, `Simplified Chinese`, `Traditional Chinese`) thành **bốn** (thêm `Tiếng Việt`); nếu `AGENTS.md` nhắc "ba ngôn ngữ", cập nhật thành bốn. Không đổi bất biến nào khác.

## Assumptions

- Ngôn ngữ spec: tiếng Việt; prompt gửi model vẫn tiếng Anh (chỉ chuỗi UI mới cần bốn catalogue).
- Cỡ chữ dùng **bậc rời rạc** (ví dụ nhỏ/vừa/lớn), không phải thanh trượt liên tục; "một tí" = **một bậc** nhỏ hơn cỡ hiện tại.
- "Tab đang xem hiện tại" là tab của panel theo cách app đang hiểu (tab của cửa sổ panel), không phải một khái niệm mới.
- Trạng thái bật/tắt trang trước hội thoại dùng cùng cơ chế loại trừ đang có của `ControlScope`.
- Nhớ tab làm việc là để **giảm** switch, không phải tắt auto-switch; tôn trọng cài đặt `autoSwitch` của người dùng.
- Dropdown/ComboBox kế thừa được cả chỗ đang dùng menu tự viết lẫn chỗ dùng control gốc của trình duyệt, vì cả hai cần mở ổn định.
- Không thêm phụ thuộc npm; chỉ dùng React/Tailwind và các icon hiện có.
- Bảy yêu cầu gom một spec là chấp nhận được: chúng ở cùng lớp giao diện và chia sẻ component.
