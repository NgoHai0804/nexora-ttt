# Quickstart: Điều khiển web có DOM và vùng đồ họa (012)

Cách chạy thử **không** thay thế tasks; đây là hướng dẫn nghiệm thu tay.

## Chuẩn bị

- Node 24 LTS, pnpm 10.34.7 (`corepack pnpm …` nếu pnpm global khác).
- `pnpm install`; `pnpm install-chrome` (một lần).
- Fixtures mới nằm ở `fixtures/pages/x-*.html` (được tạo ở Phase 2).

## A. Kiểm tĩnh (CI)

```powershell
pnpm prettier
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

Tất cả phải đạt. Test mới: prompt (`src/agent/__tests__/request.test.ts`), seed (`src/store/__tests__/skills.test.ts`), nhãn (`src/ui/__tests__/catalogues.test.ts`).

## B. Kịch bản lớp (autorun, chạy tay)

```powershell
pnpm autorun set-x          # scenarios: Sheets/Colab/canvas lai/2D/WebGL/text-only
pnpm autorun set-w --scale 2  # giữ 008: canvas/hidpi tại DPR 2
```

Kỳ vọng (từ `spec.md` SC):

- Sheets: chọn đúng sheet trong **hai sheet cùng B12**; sau sửa **đọc lại đúng ô B12**.
- Colab: nhận đúng cell trong **hai cell giống nhau**; không coi output cũ/click vừa nhận là đã chạy xong.
- Canvas lai (có danh sách DOM định danh đích và kết quả): hoàn tất **0 ảnh**.
- Canvas 2D & WebGL (một click): **đúng 1 ảnh định vị + 1 click + 1 ảnh xác minh**.
- Model text-only trên trang chỉ có hình: **bàn giao**.

## C. Đo trước/sau (eval thật, chạy tay, **không** ở CI)

```powershell
# Cần NB_LIVE=1 với key trong môi trường của fixture server (không lưu key)
$env:NB_LIVE=1; pnpm autorun eval --args '{"kind":"anthropic","model":"claude-haiku-4-5-20251001","tasks":["canvas2d","canvas-webgl","hybrid-list","sheets-b12","sheets-loop","colab-cell"]}'
$env:NB_LIVE=1; pnpm autorun eval --args '{"kind":"anthropic","model":"claude-haiku-4-5-20251001"}'
```

Chạy **cùng** model/profile/viewport trên **bản hiện tại** và **bản đề xuất**; ghi trung vị `turns`/`images`/`actions`/`toVerifiedMs` và **công bố cả lượt thất bại**. Ngưỡng: hoàn tất đúng ≥ baseline, **0** sai đích, **0** dispatch lặp; DOM thuần vẫn **0 ảnh**.

## D. Kiểm bất biến & seed

- Mở Settings → Skills sau lần chạy đầu: thấy **4 skill kèm sẵn** (`google-sheets-read`/`-write`/`-advanced`, `google-colab`; nhãn nguồn `builtin`), **đang bật**, mỗi `body` **không bị cắt**; xoá/sửa một skill kèm sẵn rồi chạy lại ⇒ **không** bị ghi đè/bật lại.
- **Chống lặp**: chạy một tác vụ đơn giản (đọc/sửa một ô) ⇒ **0** call y hệt lặp lại, trong ngân sách lượt; so với baseline (skill cũ) cho thấy số lượt giảm.
- Xác nhận `AGENTS.md`, `entrypoints/**`, `fixtures/` gốc, `package.json`/lockfile, manifest/quyền **không** đổi.
- Diffs ở `specs/012-hybrid-browser-control/` chỉ là artefact Phase 1 (không có code sản phẩm).
