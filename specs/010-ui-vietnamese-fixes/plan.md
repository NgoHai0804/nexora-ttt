# Implementation Plan: Tiếng Việt, cỡ chữ, và sửa lỗi giao diện panel/cài đặt

**Feature**: `specs/010-ui-vietnamese-fixes/spec.md` · **Branch**: `010-ui-vietnamese-fixes`
**Ngày**: 2026-12-17 · **Phụ thuộc**: `specs/003-all-tabs-single-chat` (panel dùng chung, `ControlScope`), `specs/009-agent-tool-guidance` (vài chuỗi UI). Không chờ spec nào.

## 0. Hiện trạng (đo được, không suy đoán)

- **Ngôn ngữ**: `src/store/settings.ts:11` `UiLanguage = 'auto' | 'en' | 'zh_CN' | 'zh_TW'`; `src/ui/i18n.ts:7` `Language` (thiếu `vi`), `LOADERS` (`:11`), `browserLanguage` (`:21`), `resolveLanguage` (`:27`); `src/ui/language.tsx` `LANGUAGE_NAMES`/`RESPONSE_LANGUAGES`; `src/extension/analytics-payload.ts:21` `LANGUAGES = ['en','zh_CN','zh_TW']`. `src/side-panel/message-time.ts` dùng `Intl.RelativeTimeFormat(locale)` ⇒ tự hỗ trợ `vi` khi thêm vào `Language`. Phông Inter đã có dấu Việt (`src/ui/index.css:6`).
- **Cỡ chữ**: base `text-sm` ở `src/ui/index.css:88` (`body`); vài chỗ cỡ cố định px: `Composer.tsx:532` `text-[15px]`, `App.tsx:441` `text-[24px]`, `ControlledPages.tsx:35` `text-[11px]`. Không có cài đặt cỡ.
- **Chụp màn hình**: `App.tsx:606` gửi `tabId: client.tabId`, mà `client.tabId` **cố định lúc panel tải** (`client.ts:71` `panelTabId()`); `run-manager.ts:1177 #screenshotTab` inject `injectRegion(tabId)` (`region.ts:100`) và **chỉ** báo lỗi khi `chrome.scripting.executeScript` ném; lỗi đi qua `journal.direct(..., 'error')` ⇒ vào `state.error` (`state.ts:133`) và chỉ bị xoá khi có `snapshot`. Ảnh xong **tự gửi** tại `Composer.tsx:423` (`useEffect` theo `shot`).
- **Bật/tắt trang chưa hội thoại**: `App.tsx:588-596` chỉ truyền `onExclude`/`onInclude` khi `state.conversationId` có giá trị ⇒ chưa chat thì nút ẩn. Phía worker **đã** hỗ trợ: `run-manager.ts:643` `exclude-tab → scope.remove(...)`, `:645` `include-tab → scope.include(...)`; `bindings.ts:173 remove()` **bỏ qua** conversationId; `scopeTabs(:124)` đã chịu `conversationId=''`. ⇒ lỗi **thuần panel**.
- **Tab làm việc**: `run-manager.ts:123 #lastFollow` (chỉ trong bộ nhớ worker), `:216 #follow` đổi tab/khung nhìn khi `tabId !== #lastFollow`; reset khi worker khởi động lại ⇒ lần chạy sau **switch lại** dù vẫn ở tab đó. Panel hiển thị `actingTabId` (`state.ts:34`).
- **Model ở Cài đặt**: `ProvidersSection.tsx:165` dùng `<select>` gốc cho model mặc định; `:628` dùng `<datalist>` gốc cho thêm model; `:301 ChoiceMenu` là menu tự viết (đã ổn). `ModeMenu` (`mode-menu.tsx`) và `ModelMenu` (`ModelMenu.tsx`) lặp lại cùng kiểu menu.
- **Kit**: `src/ui/kit/index.ts` chưa có Dropdown/ComboBox.

## Constitution Check

`.specify/memory/constitution.md` vẫn là **mẫu chưa điền** (không có nguyên tắc đã ratified). Ràng buộc thực tế ở `AGENTS.md`; spec 010 **không** đổi bất biến nào (chỉ lớp giao diện + một dòng trạng thái worker). Không có bảng Complexity Tracking.

Ràng buộc tự đặt sẽ giữ:
- Không import từ `src/browser-control/**`; chỉ dùng `@src/ui`, `@src/store`, `@src/llm`, `@src/extension` theo luật import hiện có.
- Không thêm phụ thuộc npm; chỉ React/Tailwind/icon sẵn có.
- `src/side-panel/**` và `src/options/**` **không** import `src/agent/**`/`src/extension/**`; giao tiếp qua protocol.
- Mọi chuỗi UI mới có ở **bốn** catalogue (`en`, `zh_CN`, `zh_TW`, `vi`).

## 1. Quyết định đã chốt

### A. Tiếng Việt (US1/FR-001..004, FR-020)

1. Thêm `'vi'` vào `UiLanguage` (`store/settings.ts`) và `Language` (`ui/i18n.ts`); `LANGUAGE_NAMES.vi = 'Tiếng Việt'`; `LOADERS.vi = () => import('./locales/vi.json')`.
2. `browserLanguage`: `tag` bắt đầu bằng `vi` ⇒ `'vi'`; `resolveLanguage`: nhận `'vi'`.
3. `src/ui/locales/vi.json` **đủ 535 khoá** như `en.json`, giữ đúng placeholder; các chuỗi giống hệt tiếng Anh (tên sản phẩm, phím tắt, `act.other`, `models.fix.ollama.linux`) thêm vào `SAME_IN_EVERY_LANGUAGE` của test khi đúng là giống.
4. `RESPONSE_LANGUAGES` thêm `{ value: 'Vietnamese', name: 'Tiếng Việt' }` (ngôn ngữ trả lời cố định; "auto" vẫn là mặc định).
5. `analytics-payload.ts` `LANGUAGES` thêm `'vi'` (thống kê ẩn danh chỉ đếm theo nhãn, không định danh).
6. `message-time.ts` **không** cần sửa; bổ sung test `messageTime(..., 'vi')`.
7. Cập nhật `docs/features/interface-languages.md` (ba → **bốn** ngôn ngữ).

### B. Cỡ chữ (US1/FR-005..007)

8. Thêm `Settings.fontSize: FontSize`, `FontSize = 'xs' | 's' | 'm' | 'l' | 'xl'`; `DEFAULT_SETTINGS.fontSize = 's'`.
   - Bậc → cỡ gốc (percent của 16px hiện tại): `xs 87.5%` (14px), `s 93.75%` (15px), `m 100%` (16px, **cỡ hiện tại**), `l 106.25%` (17px), `xl 112.5%` (18px). Mặc định `s` = **nhỏ hơn hiện tại một bậc** (FR-006).
9. Áp cỡ ở **gốc** (`document.documentElement.style.fontSize`), vì `text-sm`… của Tailwind là **rem** ⇒ mọi chỗ scale theo. Đổi vài cỡ px cố định sang rem để scale đồng nhất: `text-[15px]→text-[0.9375rem]`, `text-[24px]→text-[1.5rem]`, `text-[11px]→text-[0.6875rem]`.
10. Tránh nháy khi tải: gương giá trị vào `localStorage` (khoá `nexora.font`) và đặt trong `public/theme-init.js` (đổi tên khái niệm: script khởi tạo theme + cỡ chữ), cùng cơ chế `applyTheme`. Hàm áp cỡ ở `ui/theme.ts` cạnh `applyTheme` (`applyFont`) + `watchSystemTheme` không đụng tới.
11. Điều khiển ở `GeneralSection` (thẻ Appearance): một `SettingsRow` "Cỡ chữ" với nút `−` / nhãn bậc / nút `+`, kẹp trong `xs..xl`. Đổi giá trị ⇒ lưu `settingsStorage` + `applyFont` ngay (không tải lại).

### C. Chụp màn hình (US2/FR-008..011)

12. `App.onScreenshot`: phân giải **tab đang xem hiện tại** tại thời điểm bấm — `chrome.tabs.query({ active: true, currentWindow: true })` → `tabId`; nếu không có thì dùng `client.tabId`. Gửi `screenshot-tab` với `tabId` đó (FR-008).
13. `#screenshotTab` (worker): giữ nguyên luồng, nhưng **lỗi chụp là thông báo tạm** (transient), không nằm trong `state.error` bền. Hai lựa chọn, chốt: thêm một trường/đối tượng thông báo riêng cho lỗi chụp (ví dụ event `notice` ngắn) **hoặc** panel tự xoá `state.error` khi bắt đầu `screenshot-tab` mới; chọn **panel tự xoá** để ít chạm worker: `App` gửi một hành động xoá lỗi cục bộ trước khi gửi lệnh chụp, và reducer xoá `error` khi nhận `attached` (FR-009, SC-005).
14. `Composer`: **bỏ** `useEffect` tự gửi theo `shot` (`:423`); giữ `shot` **chỉ** để chạy hiệu ứng `nb-shot`. Ảnh chụp về qua `state.attached` → `App` thêm vào `files` (đã có), thành chip đính kèm; người dùng gõ chữ rồi bấm Gửi (FR-010, FR-011). Nút Gửi đã bật khi có `files`.
15. Giữ nguyên: tab agent đang chạy thì không chụp; huỷ (Esc) không gửi gì; giới hạn số tệp chung.

### D. Bật/tắt trang trước hội thoại (US3/FR-012)

16. `App.tsx`: **luôn** truyền `onExclude`/`onInclude`, gửi `conversationId: state.conversationId ?? ''` (protocol yêu cầu string; worker bỏ qua giá trị này ở `remove`, `include` không cần). `onOpen` (chuyển tab) giữ nguyên.
17. Xác nhận `state.tabs` được nạp khi chưa có hội thoại (timer `sync-tabs` đã gửi; worker trả `tabs`). Nếu `snapshot` chưa có `tabs`, thêm một `sync-tabs` khi panel tải.
18. Trạng thái loại trừ nằm ở `ControlScope` (`chrome.storage.session`, `bindings.ts:25`) nên **giữ** và áp cho hội thoại đầu tiên (FR-012).

### E. Nhớ tab làm việc (US4/FR-013..015)

19. Lưu tab làm việc cuối vào `chrome.storage.session` (khoá `nexora.workingTab`, giống `liveKey`/`getLive`): ghi trong `#follow` mỗi khi đổi tab; nạp vào `#lastFollow` khi `RunManager` khởi động (FR-014).
20. Nếu tab đã đóng (`chrome.tabs.get` lỗi) ⇒ bỏ mốc cũ, không lỗi (edge case). Chỉ **switch** khi `#autoSwitch()` bật; nhớ tab **không** bật auto-switch (FR-015).
21. Panel: khi `snapshot`, seed `actingTabId` từ giá trị đã lưu (một event `acting` ban đầu hoặc đọc trong snapshot) để khung "Các trang" hiện đúng "đang làm việc" sau restart. Quy tắc "chỉ đổi khi tab đổi" giữ nguyên trong run (FR-013).

### F. Dropdown/ComboBox và model ở Cài đặt (US5/US6/FR-016..019)

22. Thêm `src/ui/kit/Dropdown.tsx`: một nút (`aria-haspopup="menu"`, `aria-expanded`, `data-label`, `data-value`) + `role="menu"` chứa các mục `role="menuitemradio"` `aria-checked`; điều hướng ↑/↓/Home/End, Escape đóng và trả focus về nút, Tab rời, đóng khi bấm ngoài; tự mở **lên** khi không đủ chỗ dưới (như `ChoiceMenu`); nhận `renderItem` tùy biến và một `footer` (cho hàng effort của model).
23. Thêm `src/ui/kit/ComboBox.tsx`: input (`role="combobox"`) + danh sách `role="listbox"`/`option`; gõ để **lọc**; cho phép giá trị tự do (không bắt buộc trong danh sách); chọn phát `onChange`; điều hướng phím và đóng như Dropdown.
24. Xuất cả hai ở `src/ui/kit/index.ts` và `src/ui/components.tsx` (giữ tên public).
25. Kế thừa:
    - `ModeMenu` → `Dropdown` (giữ item hai dòng + dấu chọn + màu auto).
    - `ModelMenu` mục model → `Dropdown` (giữ hàng effort làm `footer`); logic `effortRow` giữ nguyên.
    - `ChoiceMenu` (Add provider) → `Dropdown`.
    - **Model mặc định** ở Cài đặt: `<select>` → `Dropdown` (liệt kê đủ model đã cấu hình, gồm provider custom; bỏ model `noToolCalling` như hiện tại) (FR-016).
    - **Thêm model** ở Cài đặt: `<datalist>` → `ComboBox` nạp từ `listed` (cho phép tên tự do) (FR-017).
26. Giữ **nguyên** a11y/hành vi mà test hiện có khẳng định: `role="menu"`/`menuitemradio`, `aria-checked`, `data-value`, `aria-haspopup`, đóng khi bấm ngoài, Escape (FR-018, FR-019).

## 2. Thay đổi (theo tệp)

- **Ngôn ngữ**: `src/ui/locales/vi.json` (mới); `src/store/settings.ts`; `src/ui/i18n.ts`; `src/ui/language.tsx`; `src/extension/analytics-payload.ts`; `src/ui/__tests__/catalogues.test.ts`; `src/extension/__tests__/analytics-payload.test.ts`; `src/side-panel/__tests__/message-time.test.ts`; `docs/features/interface-languages.md`; `AGENTS.md`/`docs` nơi nói "ba ngôn ngữ".
- **Cỡ chữ**: `src/store/settings.ts` (`fontSize`); `src/ui/theme.ts` (`applyFont`, hằng map bậc); `public/theme-init.js`; `src/options/GeneralSection.tsx`; `src/side-panel/index.tsx` + `src/options/index.tsx` + `entrypoints/welcome`, `entrypoints/permission` (áp `applyFont` khi tải); `src/ui/index.css` (đổi vài px→rem); `src/ui/locales/*.json` (nhãn mới).
- **Chụp màn hình**: `src/side-panel/App.tsx` (`onScreenshot` lấy tab hiện tại; xoá lỗi cũ); `src/side-panel/Composer.tsx` (bỏ tự gửi); `src/side-panel/state.ts` (xoá `error` khi `attached`); `src/extension/run-manager.ts` (`#screenshotTab` báo lỗi tạm) — *chỉ khi cần*.
- **Bật/tắt chưa chat**: `src/side-panel/App.tsx` (luôn truyền handler).
- **Nhớ tab làm việc**: `src/extension/run-manager.ts` (`#lastFollow` + đọc/ghi `chrome.storage.session`); `src/side-panel/state.ts`/`App.tsx` (seed `actingTabId`).
- **Kit + model**: `src/ui/kit/Dropdown.tsx`, `src/ui/kit/ComboBox.tsx` (mới); `src/ui/kit/index.ts`; `src/ui/components.tsx`; `src/ui/mode-menu.tsx`; `src/side-panel/ModelMenu.tsx`; `src/options/ProvidersSection.tsx`.

Không đổi: `src/browser-control/**`, `src/agent/**`, `src/llm/**`, schema lưu trữ, `manifest`/quyền.

## 3. Kiểm thử

**Unit (Vitest) — thêm/bổ sung:**
- `src/ui/__tests__/catalogues.test.ts`: thêm `vi` vào `catalogues`; khẳng định `vi` đủ khoá, đúng placeholder; `browserLanguage('vi-VN')==='vi'`; `setLanguage('vi')` cho chuỗi Việt đã biết.
- `src/extension/__tests__/analytics-payload.test.ts`: `LANGUAGES` gồm `'vi'`.
- `src/side-panel/__tests__/message-time.test.ts`: `messageTime(...,'vi')` khác rỗng/đúng dạng.
- `src/ui/kit/__tests__/kit.test.tsx`: Dropdown (mở/đóng, `menuitemradio`, chọn phát `onChange`, Escape trả focus, bấm ngoài đóng); ComboBox (lọc khi gõ, chọn, giá trị tự do); cả hai render server không lỗi.
- `src/store/__tests__/storage.test.ts`: `mergeSettings` giữ `fontSize` mặc định `'s'`; một profile cũ (không có `fontSize`) nhận `'s'`; `'vi'` là `UiLanguage` hợp lệ.
- `src/side-panel/__tests__/controlled-pages.test.tsx`: giữ các khẳng định hiện có; thêm: khi **không** có `actingTabId`, nút exclude hiện (tức `onExclude` được truyền luôn — test ở mức `App` nếu có, hoặc ở `ControlledPages` với handler).

**Giữ test hiện có**: `kit.test.tsx`, `controlled-pages.test.tsx`, `effort-row.test.ts`, `pick-model.test.ts`, `catalogues.test.ts` không đổi kỳ vọng (trừ khi mở rộng).

**Chạy**: `pnpm prettier` · `pnpm lint` · `pnpm type-check` · `pnpm test` · `pnpm build`.

**Kiểm bằng trình duyệt (autorun, chạy tay — không ở CI):**
- `pnpm autorun languages` (mở rộng chọn `vi`), `panel-screenshot-tab` (chụp đúng tab, không tự gửi; đổi tab không còn lỗi cũ), `panel-tabs` (bật/tắt trước hội thoại), `appearance` (cỡ chữ), `model-picker` (danh sách model ở Cài đặt).

## 4. Hạn mức chốt

| Hạng mục | Giá trị |
|---|---|
| Số catalogue ngôn ngữ | 4 (`en`, `zh_CN`, `zh_TW`, `vi`) |
| Khoá trong `vi.json` | đủ 535 như `en.json`, 0 thiếu / 0 thừa |
| Bậc cỡ chữ | 5: `xs, s, m, l, xl` → 87.5%, 93.75%, 100%, 106.25%, 112.5% |
| Cỡ chữ mặc định | `s` (93.75% ≈ 15px) = nhỏ hơn cỡ hiện tại (`m` = 16px) **một bậc** |
| Cỡ chữ nhỏ nhất / lớn nhất | 14px / 18px |
| Lần switch khi agent ở cùng một tab | đúng **1** lần |
| Khoá lưu tab làm việc | `nexora.workingTab` trong `chrome.storage.session` |
| Component mới | 2 (`Dropdown`, `ComboBox`) |
| Chỗ kế thừa | 5 (ModeMenu, ModelMenu, ChoiceMenu, model mặc định, thêm model) |
| Lần tự gửi sau khi chụp ảnh | **0** |

## 5. Rủi ro & xử lý

- **Cỡ chữ và đơn vị cố định**: vài `text-[Npx]` không scale theo rem ⇒ đổi sang rem ở §1.B.9; rà các cỡ px còn lại trong `src/ui/**`, `src/side-panel/**`, `src/options/**`.
- **Nháy khi tải (font)**: mirror `localStorage` + `theme-init.js` như theme; áp lại khi settings nạp xong.
- **Lỗi chụp dính lại**: đây là rễ của US2; xử lý bằng xoá `state.error` khi bắt đầu chụp + khi nhận `attached`; kiểm SC-005.
- **Nhớ tab qua restart**: `chrome.storage.session` mất khi đóng trình duyệt — chấp nhận (mốc chỉ có nghĩa trong một phiên trình duyệt). Nếu tab đã đóng ⇒ bỏ mốc, không lỗi.
- **Kế thừa component phá a11y/test**: giữ **đúng** `role`/`data-*`/hành vi phím như component cũ; viết test kit trước khi thay chỗ dùng.
- **Bật/tắt trước hội thoại**: `conversationId=''` chỉ hợp lệ vì `remove()` bỏ qua tham số; thêm test ở `bindings.test.ts` cho `remove('', id)`/`include(id)` khi chưa có `live`.
- **`vi.json` dịch thiếu/sai placeholder**: test catalogue bắt buộc; không tự rút gọn khoá.
- **Đụng `AGENTS.md`**: chỉ đổi "ba ngôn ngữ" → "bốn"; **không** đổi bất biến.
