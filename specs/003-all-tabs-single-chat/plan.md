# Implementation Plan: Bỏ nhóm tab, một hội thoại dùng chung cho mọi tab

**Branch**: `003-all-tabs-single-chat` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Note**: Kế hoạch dựa trên spec đã chốt (4 phiên làm rõ). Thực thi theo quy ước speckit; commit/PR theo `CONTRIBUTING.md`.

## Summary

Bỏ hoàn toàn mô hình "hội thoại = một nhóm tab" và thay bằng **một hội thoại dùng chung** điều khiển **mọi tab http/https ở mọi cửa sổ**. Side panel trở thành **một panel dùng chung** (mở/đóng đồng bộ mọi tab), giao thức panel đơn giản đi (bỏ hội thoại theo tab, bỏ `share/unshare` theo nhóm, bỏ `ownerRunning`). Chỉ báo đổi thành: **viền cam chỉ ở tab agent đang thao tác** + **nút switch** và **công tắc tự động switch** trong panel; bỏ trình chọn `@`.

Đây là thay đổi **lớp extension/agent + UI**: bất biến của `src/browser-control/` và ranh giới agent (`AGENTS.md`) giữ nguyên; không thêm dependency.

## Technical Context

**Language/Version**: TypeScript 6.0.3, React 18.3.1, WXT 0.21.4, Vitest 5.0.5, `@types/chrome`.

**Primary Dependencies**: **Không thêm dependency.** Dùng API sẵn có: `chrome.tabs`, `chrome.windows`, `chrome.sidePanel`, `chrome.storage.session`, `chrome.action`. **Bỏ** `chrome.tabGroups`.

**Storage**: `chrome.storage.session` giữ phạm vi phiên (tab bị bỏ điều khiển, tab→origin nếu còn cần). `chrome.storage.local` thêm một cài đặt **`autoSwitch`** (mặc định `true`) trong `src/store/settings.ts`. Hội thoại vẫn ở IndexedDB (không đổi lược đồ); **một** hội thoại "đang sống" (`RunRecord.tabs`/`Conversation.tabs` đổi nghĩa thành "tab lúc chạy", không phải "tab của nhóm").

**Testing**: `pnpm test` (Vitest) cho phần thuần (lọc phạm vi, opt-out, cài đặt autoSwitch, catalogue parity). Phần cần trình duyệt (`pnpm autorun`) cho panel global và viền cam; cập nhật các check/scenario liên quan nhóm. Cổng: `prettier --check`, `lint`, `type-check`, `test`, `build`, và `autorun permission-warnings`.

**Target Platform**: Chrome/Edge MV3, `minimum_chrome_version: 125`. `chrome.sidePanel.open` cần **cử chỉ người dùng** (xem Ghi chú kỹ thuật trong spec).

**Project Type**: Single-package browser extension (WXT). Không backend.

**Performance Goals**: Panel ở mọi tab vẫn nhẹ (không tăng số listener theo số tab không cần thiết); cập nhật danh sách tab phải gộp (debounce) khi nhiều tab mở/đóng/điều hướng liên tục.

**Constraints**: Bất biến `src/browser-control/` không đổi; một thay đổi mỗi PR; `pnpm`; `import type`. Việc mở panel ngoài cử chỉ bị Chrome chặn → **degrade loudly**.

**Scale/Scope**: Chạm `src/extension/*` (bindings, run-manager, panel, agent-session, border, selection, notify, panel-port), `src/ui/protocol.ts`, `src/side-panel/*`, `src/store/{settings,types}.ts`, `src/ui/manifest-permissions.ts`, `wxt.config.ts`, các `src/background/checks/*` + `scenarios/set-i.ts` + `manifest-permissions.test.ts`, 3 catalogue, `docs/`, `AGENTS.md`.

## Quyết định thiết kế (Design decisions)

1. **Phạm vi điều khiển suy ra, không nhóm**: thay `TabScope` bằng một `ControlScope` không lưu nhóm. Phạm vi = `chrome.tabs.query({})` lọc **http/https**, **trừ site bị chặn** (`permissions.blockedSites()`) và **trừ tab người dùng đã "bỏ điều khiển"** (tập `excluded` trong `storage.session`). Bỏ `chrome.tabs.group/ungroup/move`, `chrome.tabGroups.update`, `colorOf`, `#group`, `#groupChanged`. Trang không điều khiển được (`chrome://`, trang extension, DevTools, PDF viewer, new tab page) bị lọc; yêu cầu nhắm vào chúng được nêu rõ lý do.
2. **Một hội thoại "đang sống"**: worker giữ `liveConversationId` (biến module, khôi phục từ hội thoại `status` chưa xong/`updatedAt` mới nhất nếu cần). `#subscribe` luôn trả về hội thoại dùng chung (trừ khi người dùng đang xem một hội thoại cũ từ Recent tasks). Bỏ khái niệm "tab thuộc hội thoại nào" trong `bindings.ts`; `Conversation.tabs`/`RunRecord.tabs` thành **ảnh chụp tab lúc chạy**.
3. **Panel toàn cục**: trong `wxt.config.ts`, **đặt** `side_panel.default_path = 'sidepanel.html'` (thay vì `delete`), để panel **sẵn sàng trên mọi tab**. `panel.ts` mở bằng `chrome.sidePanel.open({ tabId })` trong cử chỉ; **đóng đồng bộ** bằng `chrome.sidePanel.setOptions({ enabled: false })` toàn cục (rồi bật lại khi mở lần sau). Bỏ `setOptions({ tabId, enabled })` theo từng tab ở `bindings.ts`, `selection.ts`, `Welcome.tsx` — chỉ `setOptions({ enabled: true })` toàn cục + `open`.
4. **Viền cam theo tab đang thao tác**: `PageBorder` thêm tín hiệu "tab đang thao tác" (từ `beforePress`, cue `tabs`, screenshot) và **chỉ** bật glow ở tab đó; mọi tab khác tắt. Đây là thay đổi hành vi so với "glow trên mọi tab của hội thoại" hiện tại.
5. **Tự động switch = focus tab + cửa sổ + mở panel**: một cài đặt `autoSwitch` (mặc định `true`, nhớ giữa phiên). Ở tín hiệu "tab đang thao tác" như mục 4: `chrome.tabs.update(tabId, { active: true })` + `chrome.windows.update(windowId, { focused: true })`, và **cố** mở panel ở cửa sổ đó; nếu Chrome chặn mở ngoài cử chỉ → **degrade loudly** (không lỗi cứng, việc focus vẫn xảy ra). Tương tác với quy tắc "view follows the agent" (`watching`/`reveal`) hiện có: thay `reveal` bằng điều kiện "autoSwitch bật **hoặc** người dùng đang ở một tab được điều khiển".
6. **UI panel**: `ControlledPages.tsx` đổi thành danh sách **trang trong phạm vi**: mỗi dòng có **nút switch** (chuyển tab), **nút bỏ điều khiển** (opt-out/bật lại) và trạng thái "đang thao tác"; thêm **công tắc tự động switch**. Một phần hiển thị tự cập nhật khi tab mở/đóng/điều hướng **và** theo tín hiệu "tab đang thao tác".
7. **Bỏ `@`**: xoá `TabPicker` khỏi `App.tsx`/`TabBar.tsx` và phần xử lý `@` trong `Composer.tsx`; giữ chip trích dẫn (selection) nếu còn.
8. **Dọn quyền**: bỏ `tabGroups` khỏi `OPTIONAL_PERMISSIONS` (`src/ui/manifest-permissions.ts`); cập nhật comment và mọi check nhắc tới nó; `pnpm autorun permission-warnings` phải **không** thêm cảnh báo cài đặt.

## Ghi chú kỹ thuật / rủi ro

- **`sidePanel.open` cần cử chỉ**: mở thêm mở tự động (mục 5) và mở ở cửa sổ khác không thể thực hiện ngoài cử chỉ; phải **degrade loudly**, và chỉ **đóng** mới áp được toàn cục.
- **`sidePanel` không có API "đóng"**: dùng `setOptions({ enabled: false })` để ẩn toàn cục, rồi bật lại (`enabled: true`) khi người dùng mở lần sau; `default_path` giữ panel sẵn sàng trên mọi tab.
- **Đồng bộ mở/đóng giữa các cửa sổ**: side panel thuộc từng cửa sổ; "đóng tất cả" được, "mở tất cả" không. Ghi rõ trong UI/notice khi có giới hạn.
- **`watching`/`reveal`**: vì mọi tab đều trong phạm vi, quy tắc cũ ("chỉ tab của hội thoại") mất nghĩa; định nghĩa lại (mục 5) để agent vẫn không tự đổi tab khi người dùng không muốn.
- **Tab do trang mở** (`restoreView`): giữ hành vi đưa tab của người dùng lại lên trên, trừ khi `autoSwitch` bật.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Hiến pháp tại `.specify/memory/constitution.md` vẫn là template chưa phê chuẩn — không có cổng nào được định nghĩa → **PASS** (không có `[NEEDS CLARIFICATION]` trong spec). Ràng buộc thật: `AGENTS.md` (không dependency chưa duyệt; giữ bất biến `src/browser-control/`; một thay đổi mỗi PR; `pnpm`; `import type`).

**Lưu ý hiến pháp phi chính thức**: feature này **thay đổi ràng buộc cố định** trong `AGENTS.md` ("side panel per tab", tab group thuộc bản phát hành đầu) — đã được người dùng chốt; mục "Đề xuất cập nhật `AGENTS.md`" trong spec liệt kê các chỉnh sửa.

## Project Structure

### Documentation (this feature)

```text
specs/003-all-tabs-single-chat/
├── spec.md              # Yêu cầu (đã có)
├── plan.md              # File này
└── tasks.md             # Danh sách việc (kèm theo)
```

### Source Code (repository root)

```text
src/
├── extension/
│   ├── bindings.ts          # TabScope → ControlScope: bỏ nhóm, phạm vi suy ra, opt-out, bỏ tabGroups
│   ├── run-manager.ts       # một hội thoại đang sống; bỏ ownerRunning/#takeUp/release theo nhóm; status badge-only
│   ├── panel.ts             # panel toàn cục: default_path; open trong cử chỉ; đóng đồng bộ
│   ├── selection.ts         # panel đã toàn cục: bỏ enable theo tab, chỉ open
│   ├── notify.ts            # mở panel vẫn theo cử chỉ; kiểm lại với mô hình toàn cục
│   ├── border.ts            # viền cam CHỈ ở tab đang thao tác; tín hiệu acting
│   ├── agent-session.ts     # reveal/watching định nghĩa lại; cue tabs → acting + autoSwitch
│   ├── panel-port.ts        # kiểm lại mở panel
│   └── __tests__/           # border.test, live-pair.test… cập nhật nếu cần
├── ui/
│   ├── protocol.ts          # ScopeTab/lệnh share-unshare/bound: đơn giản hóa
│   ├── manifest-permissions.ts  # bỏ 'tabGroups'
│   └── locales/{en,zh_CN,zh_TW}.json  # chuỗi mới (switch, bỏ điều khiển, tự động switch)
├── side-panel/
│   ├── App.tsx              # bỏ @ picker; ControlledPages mới; công tắc autoSwitch
│   ├── ControlledPages.tsx  # danh sách trang trong phạm vi + switch + opt-out + acting
│   ├── TabBar.tsx           # bỏ TabPicker (@)
│   ├── Composer.tsx         # bỏ xử lý @
│   └── state.ts
├── store/
│   ├── settings.ts          # thêm autoSwitch (mặc định true)
│   └── types.ts             # Conversation.tabs/RunRecord.tabs: "tab lúc chạy"
└── background/
    ├── checks/{panel-tabs,panel-history,panel-move-tab,optional-permissions,upgrade}.ts
    └── scenarios/set-i.ts   # 'I-outside-group' cập nhật/bỏ

wxt.config.ts                # side_panel.default_path (không xoá); comment quyền
docs/features/{agent-and-side-panel,working-indicator}.md   # mô tả mới
AGENTS.md                    # cập nhật ràng buộc cố định (theo spec)
```

**Structure Decision**: Không tạo thư mục đỉnh mới; `ControlScope` ở lại `src/extension/bindings.ts` (thay `TabScope`). UI nằm ở `src/side-panel/`. Đổi protocol trong `src/ui/protocol.ts` (không thêm entry).

## Chia PR (theo `CONTRIBUTING.md`: một thay đổi mỗi PR)

| PR | Nhánh | Nội dung | Story |
|---|---|---|---|
| PR-A | `003a-scope-single-chat` | `ControlScope` (mọi tab http/https, mọi cửa sổ, chặn, opt-out), bỏ nhóm; một hội thoại đang sống; bỏ `ownerRunning`/`#takeUp`/release theo nhóm; bỏ `tabGroups` + `wxt.config` comment | US1, US2, US4 |
| PR-B | `003b-global-panel` | `side_panel.default_path`; `open` trong cử chỉ; **đóng đồng bộ** toàn cục; bỏ enable theo tab (`bindings/selection/Welcome/notify`) | US2 |
| PR-C | `003c-acting-indicator` | Viền cam chỉ tab đang thao tác; tín hiệu acting + `autoSwitch` (setting) + focus tab/cửa sổ + cố mở panel (degrade loudly) | US3 |
| PR-D | `003d-panel-ui` | `ControlledPages`: nút switch, nút bỏ điều khiển, công tắc tự động switch, dòng đang thao tác; bỏ `@`; chuỗi 3 catalogue | US3, US4 |
| PR-E | `003e-checks-docs` | Cập nhật checks/scenarios/tests (`panel-*`, `optional-permissions`, `upgrade`, `set-i`, `manifest-permissions.test`); `docs/`, `AGENTS.md` | US4 |

PR-A là **nền**; PR-B/C/D phụ thuộc PR-A; PR-E sau cùng. Vì "một thay đổi mỗi PR", PR-A có thể lớn — nếu cần, tách tiếp phần bỏ `tabGroups`/checks sang PR-E.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| PR-A gộp bỏ nhóm + một hội thoại + phạm vi | Ba thứ này là **một** thay đổi mô hình: bỏ nhóm mà chưa có "một hội thoại" thì không có cách quyết định tab nào cho phiên nào | Tách rời sẽ tạo trạng thái trung gian không chạy được |
| Đổi nhiều check/scenario ở PR-E | Các check đang khẳng định hành vi nhóm (bị bỏ) — phải đổi để CI/`autorun` còn đúng | Giữ lại sẽ đỏ hoặc kiểm hành vi không còn tồn tại |
| Thay đổi `AGENTS.md` | Ràng buộc cố định ("side panel per tab", tab group) bị bỏ theo yêu cầu người dùng | Không sửa thì tài liệu hướng dẫn sai cho người đóng góp |
