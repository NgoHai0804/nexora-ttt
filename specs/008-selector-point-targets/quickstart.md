# Quickstart: kiểm chứng selector và point target

**Feature**: `specs/008-selector-point-targets` · **Ngày**: 2026-12-17

Hướng dẫn chạy để chứng minh feature hoạt động đầu-cuối. Không chứa mã cài đặt.

## Điều kiện trước

- Node 24, pnpm 10.34.7 (`corepack pnpm` nếu pnpm toàn cục khác).
- `pnpm install` đã chạy; `pnpm install-chrome` đã cài Chrome for Testing.
- Fixture server chạy khi dùng `pnpm autorun` (nó tự khởi động).

## Kiểm thử đơn vị

```powershell
pnpm test
```

Kỳ vọng: các test mới đạt —
- `core/__tests__/selector-target.test.ts`: khớp 1/0/>1 và tái kiểm tra (payload `selector-query.json`).
- `core/__tests__/point-target.test.ts`: quy đổi `origin`/`scale`/scroll, thiếu `lastShot`, scale 2 (payload `point-shot.json`).
- `protocol.test.ts`: `targetMechanism` render.
- `agent/__tests__/loop.test.ts`: schema `target` bỏ nhánh point khi `!vision`.

## Cổng chất lượng

```powershell
pnpm prettier
pnpm lint
pnpm type-check
pnpm build
```

Kỳ vọng: tất cả đạt.

## Kịch bản trình duyệt (set W)

```powershell
pnpm autorun scenarios --args '{"sets":["W"]}'
```

Kỳ vọng (mỗi dòng báo `pass: true`):

| Kịch bản | Kiểm điều gì | Kỳ vọng |
|---|---|---|
| W-1 | Selector khớp duy nhất, click | Đúng node; biên nhận `targetMechanism: "selector"` |
| W-2 | Selector 0 / >1 | Lỗi `NO_MATCH` / `AMBIGUOUS_TARGET` |
| W-3 | Point trên fixture canvas (vision) | Gửi tới toạ độ chọn; biên nhận `point` |
| W-4 | Point khi chưa có ảnh chụp | Lỗi có kiểu ("take a new screenshot") |
| W-5 | Point trên nút delete | Vẫn hỏi category delete |

## Hồi quy

```powershell
pnpm autorun scenarios --args '{"sets":["D"]}'
```

Kỳ vọng: click/pointer cũ không hồi quy.

```powershell
pnpm autorun permission-warnings
```

Kỳ vọng: 0 cảnh báo cài đặt mới (SC-005).

## Kiểm tra bằng tay (tuỳ chọn)

1. `pnpm dev`, nạp `dist/` unpacked; mở bảng thử bằng lệnh `open-test-panel`.
2. Mở fixture `w-selector.html`; gọi `click` với `{ "selector": "#save-draft" }` → biên nhận ghi selector.
3. Mở fixture `w-canvas.html`; chụp `screenshot` (có `labels`), rồi `click` với `{ "x": …, "y": … }` → biên nhận ghi point.
4. Xác nhận `AGENTS.md` đã sửa theo FR-011 (SC-006).
