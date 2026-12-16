# Implementation Plan: Cải thiện giao diện (UI improvement)

**Branch**: `002-ui-improvement` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Note**: Kế hoạch này dựa trên spec và phần phỏng vấn intent (why-now / who / success / constraint). Thực thi vẫn đúng quy ước speckit.

## Summary

Đổi phần giao diện của extension thành một sản phẩm độc lập **"Nexora TTT"**: đổi tên mọi chỗ người dùng thấy, đổi màu chủ đạo sang **cam `#D97757`**, nhúng font **Inter** (đọc đúng tiếng Việt), tách một **UI kit** dùng chung để panel và Cài đặt cùng dùng, gom danh sách **trang đang điều khiển** vào một khung thu gọn, làm **Cài đặt** thân thiện hơn, thêm **hiệu ứng có mục đích** cho thao tác chính, và chuẩn hóa **bộ icon**. Phạm vi đầy đủ — không hoãn mục nào; rủi ro chính là thời gian của một người làm, nên chia thành chuỗi PR nhỏ.

Đây là thay đổi **thuần lớp UI**: không đụng `src/browser-control/`, không đổi hành vi agent hay luồng nghiệp vụ.

## Technical Context

**Language/Version**: TypeScript 6.0.3, React 18.3.1, Tailwind CSS 3.4.17, WXT 0.21.4, Vitest 5.0.5.

**Primary Dependencies**: **Không thêm dependency mới.** Font Inter dùng **bản có sẵn đủ dấu tiếng Việt**, đi kèm dưới dạng **asset tĩnh** trong `public/fonts/` (không phải gói npm, không thêm dev tool subset). Bộ icon là **SVG tự vẽ/vendor** trong `src/ui/icons.tsx` (đã chốt, không dùng `@tabler/icons-react`).

**Storage**: Đây là **sản phẩm mới, chưa có người dùng** → đổi **sạch cả định danh lưu trữ** cùng tên hiển thị: tiền tố khoá `chrome.storage` (`nb.*`), tên IndexedDB và kho hội thoại/tệp trong `src/store/db.ts`. Không cần bước di trú; nhưng phải đổi **nhất quán** để không đọc/ghi lệch khoá trong lúc phát triển.

**Testing**: `pnpm test` (Vitest) — test hiện có cho `src/ui`/`src/side-panel`/`src/options` phải tiếp tục xanh; test tính chẵn catalogue (`src/ui/__tests__/catalogues.test.ts`) bắt buộc đạt với mọi khoá mới; thêm unit test cho logic khung trang và token motion. Cổng chất lượng: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`. Kiểm thị giác bằng `pnpm autorun` (chụp màn hình panel + Cài đặt, 3 ngôn ngữ, light/dark).

**Target Platform**: Chrome/Edge MV3 (side panel của extension, trang options, welcome, permission). CSP MV3 — **font phải cục bộ**, không tải mạng. Phát hành cho **Chrome Web Store + Edge Add-ons**.

**Project Type**: Single-package browser extension (WXT). Không có backend.

**Performance Goals**: Không nhảy bố cục (CLS) khi agent stream; font subset (latin + latin-ext) + `woff2` + `preload`, `font-display: swap`; giữ bundle nhỏ (không thêm thư viện icon/font lớn).

**Constraints**: Một người làm, khan thời gian → chia PR nhỏ, mỗi PR một thay đổi (`CONTRIBUTING.md`); không thêm dependency chưa duyệt; giữ quy tắc import trong `AGENTS.md`; mọi hiệu ứng tôn trọng `prefers-reduced-motion`; giữ tương phản AA cho chữ.

**Scale/Scope**: ~30 tệp UI (`src/ui`, `src/side-panel`, `src/options`), `entrypoints/*/index.html`, `public/` (brand + font), `tailwind.config.ts`, 3 catalogue ngôn ngữ, cộng tài liệu (`README.md`, `PRIVACY.md`, `docs/`) và asset store.

## Quyết định thiết kế (Design decisions)

1. **Token màu — override có chủ đích**: giữ **cấu trúc** token của bộ quy chuẩn web (`stack-kit/specs/web`), nhưng override **Brand sang cam** và tách **token `link` đậm hơn** cho chữ nhỏ trên nền sáng (AA). Ghi rõ trong comment `src/ui/index.css` rằng đây là override *có ý*, để không ai "sửa lại cho đúng chuẩn xanh".
2. **Font**: nhúng **bản Inter có sẵn** (`woff2`, đủ dấu Việt) trong `public/fonts/`, khai báo `@font-face` cục bộ; `font-sans` (Tailwind) trỏ Inter; **bỏ** font serif cho câu trả lời (`.nb-answer`) vì che dấu kém; thêm `<link rel="preload">` trong các entry HTML dùng UI.
3. **UI kit**: tạo `src/ui/kit/` (Button, IconButton, Field, Input, Select, Card, Chip, Switch, Menu, Tooltip, Notice, EmptyState) với variant + token; `src/ui/components.tsx` hiện có chuyển thành lớp mỏng re-export để không phá import cũ; migrate dần panel và Cài đặt.
4. **Khung trang đang điều khiển**: component mới `src/side-panel/ControlledPages.tsx` thay dãy chip trong `TabBar`; có tiêu đề khung (icon + số lượng) + một dòng/trang (favicon + tiêu đề + tên miền + bỏ chia sẻ); **thu gọn mặc định khi > 1 trang** và **bấm một dòng thì chuyển sang tab đó**; hỗ trợ `aria-expanded`/`aria-controls`; favicon thiếu/lỗi → icon thay thế.
5. **Motion token**: biến CSS cho duration/easing trong `index.css`; mọi hiệu ứng mới đặt sau `motion-safe:` và nằm trong khối `prefers-reduced-motion` sẵn có. Hiệu ứng chụp ảnh chỉ **nháy nhẹ ở nút/chip**, **không chớp trắng toàn màn hình**.
6. **Icon**: chuẩn hóa nét **1.5px** (hiện 1.8px) theo lưới 24, size 16/20/24; **vendor SVG** trong `src/ui/icons.tsx` theo hình học Tabler — **đã chốt, không thêm dependency**.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Hiến pháp tại `.specify/memory/constitution.md` vẫn là template placeholder chưa phê chuẩn — không có cổng nào được định nghĩa. Kết quả: **PASS** (không có ràng buộc nào bị vi phạm; không có `[NEEDS CLARIFICATION]` trong spec). Đề xuất: chạy `/speckit.constitution` để phê chuẩn nguyên tắc thật; tới lúc đó cổng này chỉ mang tính tham khảo.

Ràng buộc dự án thật cần tuân (`AGENTS.md`): không thêm dependency chưa duyệt; giữ bất biến `src/browser-control/`; một thay đổi mỗi PR; dùng `pnpm`; `import type` cho import chỉ kiểu.

## Project Structure

### Documentation (this feature)

```text
specs/002-ui-improvement/
├── plan.md              # File này
├── spec.md              # Yêu cầu (đã có)
└── tasks.md             # Danh sách việc (Phase 2 — file kèm theo)
```

### Source Code (repository root)

Chỉ các nhánh UI thay đổi. Cây bên dưới là các tệp sẽ chạm chính.

```text
src/
├── ui/
│   ├── index.css                 # Token màu (override Brand cam) + @font-face + motion token
│   ├── components.tsx            # Re-export lớp mỏng sang kit
│   ├── kit/                      # UI kit mới (Button, IconButton, Field, ... EmptyState)
│   │   └── __tests__/            # Unit test component kit
│   ├── icons.tsx                 # Chuẩn hóa icon 1.5px + icon mới + Logo/LogoMark
│   ├── theme.ts                  # Giữ nguyên cơ chế; chỉ áp token mới
│   ├── locales/{en,zh_CN,zh_TW}.json  # Chuỗi mới (tên, khung trang, Cài đặt)
│   └── __tests__/catalogues.test.ts   # Bắt buộc đạt với khoá mới
├── side-panel/
│   ├── App.tsx                   # Bỏ chip TabBar cũ, dùng ControlledPages
│   ├── ControlledPages.tsx       # Khung trang thu gọn (mới)
│   ├── TabBar.tsx                # Giữ TabPicker nếu cần; bỏ phần chip
│   ├── Composer.tsx              # Placeholder/gợi ý `@` viết lại
│   └── __tests__/                # Test logic khung + recall
└── options/                      # Các Section + Card dùng UI kit, bố cục thẻ
    ├── App.tsx
    ├── *_Section.tsx / *Card.tsx
    └── __tests__/

entrypoints/{sidepanel,options,welcome,permission}/index.html  # Preload font

public/
├── fonts/                        # Inter có sẵn đủ dấu Việt (mới)
├── icon-128.png, icon-32.png     # Làm mới theo nhận diện
├── _locales/{en,zh_CN,zh_TW}/messages.json  # extName/extDescription/actionTitle
└── brand/{logo-horizontal.png, wave.jpg, panel-wave.png}   # Làm mới tông cam

tailwind.config.ts                # Map token mới (brand hover/pressed/light, link), font-family
wxt.config.ts                     # (kiểm tra) tên/description qua __MSG
README.md, PRIVACY.md, docs/      # Cập nhật tên/asset; không đổi nội dung chính sách
```

**Structure Decision**: Thay đổi khu trú trong lớp UI. UI kit mới sống ở `src/ui/kit/` (nhóm theo "kit", đồng bộ với `src/ui` hiện có); khung trang mới sống cạnh panel ở `src/side-panel/` vì nó chỉ panel dùng. Tài nguyên thương hiệu mới đặt trong `public/brand/` và `public/fonts/`. Không tạo thư mục đỉnh mới ngoài `specs/002-ui-improvement/`.

## Chia PR (theo `CONTRIBUTING.md`: một thay đổi mỗi PR)

Thứ tự tối ưu: token/font là nền, làm trước; tên/asset tác động cao; phần còn lại sau.

| PR | Nhánh | Nội dung | Story |
|---|---|---|---|
| PR-1 | `002a-brand-tokens` | Override Brand cam + token `link` + map Tailwind + `theme-init.js`/`accent-color` + motion token | US1, US6, US7 |
| PR-2 | `002b-font-inter` | Nhúng Inter, `font-sans`, bỏ serif ở `.nb-answer`, preload | US3 |
| PR-3 | `002c-rename-nexora-ttt` | Đổi chuỗi 3 catalogue + `public/_locales` + prompt/export + README/PRIVACY/docs | US1 |
| PR-4 | `002d-logo-and-assets` | Logo/mark mới, icon, làm lại `wave`/`panel-wave` | US1 |
| PR-5 | `002e-ui-kit` | Tạo kit + migrate panel & Cài đặt (giữ hành vi) | US2 |
| PR-6 | `002f-controlled-pages` | Khung trang thu gọn + gợi ý `@` | US4 |
| PR-7 | `002g-settings-polish` | Bố cục/Card/empty state/feedback Cài đặt | US5 |
| PR-8 | `002h-motion` | Áp hiệu ứng theo Motion Catalog | US6 |
| PR-9 | `002i-icons` | Chuẩn hóa bộ icon + icon mới | US7 |

Store listing (ảnh chụp, tile, mô tả) là bước phát hành **ngoài repo**; `README/PRIVACY/docs` cập nhật trong PR-3/PR-4.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| PR-5 migrate nhiều tệp panel + Cài đặt | Để có một nguồn component duy nhất, đổi token/motion một chỗ là toàn bộ theo | Sửa từng màn hình sẽ tái tạo nợ và lệch nhau — đúng cái spec muốn dẹp |
| Override Brand khỏi bộ quy chuẩn | Người dùng yêu cầu màu cam và nhận diện riêng | Giữ xanh chuẩn sẽ không đạt "sản phẩm riêng, chỉn chu" |

*Ghi chú*: Không có vi phạm hiến pháp (placeholder). Hai dòng trên là thay đổi cấu trúc có chủ đích, được biện minh bởi spec.
