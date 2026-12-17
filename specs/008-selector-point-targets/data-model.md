# Data Model: Selector và point target

**Feature**: `specs/008-selector-point-targets` · **Ngày**: 2026-12-17

Không có lưu trữ bền vững mới. Mọi thực thể dưới đây sống trong bộ nhớ của service worker và bị vứt đi sạch khi gỡ debugger, đóng tab hoặc điều hướng (bất biến #9). Đây là nguồn chuẩn cho ràng buộc trường.

## Entity: Target (union, `protocol/schemas.ts`)

| Trường | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `ref` | string | `^[a-zA-Z]+\d+$`, 1..64 | Nhánh ref (ưu tiên mặc định) |
| `role`,`name`,`nth`,`within` | — | — | Nhánh semantic |
| `selector` | string | min 1 | Nhánh selector (capability `selector`) |
| `x`,`y` | number | — | Nhánh point, CSS pixel của ảnh gần nhất (capability `vision`) |

- Phân biệt nhánh bằng `isRefTarget`/`isSemanticTarget`/`isSelectorTarget`/`isPointTarget`.
- Một request mang đúng một nhánh.

## Entity: SelectorTarget

| Trường | Kiểu | Ràng buộc | Nguồn |
|---|---|---|---|
| `selector` | string | min 1 | `SelectorTargetSchema` |
| Số node khớp | number | phải bằng **1** | `DOM.querySelectorAll` |

- Khớp 0 → `NO_MATCH`; >1 → `AMBIGUOUS_TARGET`.
- Không xuyên shadow root (kể cả mở).

## Entity: PointTarget

| Trường | Kiểu | Ràng buộc | Nguồn |
|---|---|---|---|
| `x`,`y` | number | trong khung nhìn | CSS pixel của ảnh gần nhất |

- Bắt buộc có `ScreenshotRecord` mới nhất cho tab; nếu không → lỗi có kiểu.
- Toạ độ ngoài khung nhìn → `NOT_VISIBLE`.

## Entity: ScreenshotRecord (`TabState.lastShot`)

| Trường | Kiểu | Ý nghĩa |
|---|---|---|
| `origin` | `{x,y}` | Góc trên-trái của ảnh theo CSS pixel của trang |
| `scale` | number | Device pixel trên mỗi CSS pixel (bắt DPR/Retina) |
| `cssWidth`,`cssHeight` | number | Kích thước ảnh theo CSS pixel (`width/scale`) |
| `actionSeq` | number | `actionSeq` lúc chụp; point chỉ nhận khi còn khớp |
| `loaders` | `Array<[frameId, loaderId]>` | Tài liệu lúc chụp; point chỉ nhận khi còn khớp |
| `at` | number | Thời điểm chụp (ms) |

- Ghi trong handler `screenshot`; xoá khi `tab.last` bị vô hiệu quá (điều hướng/detach).

## Entity: ResolvedTarget (`core/interaction/resolve.ts`)

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `record` | `RefRecord` | Ref đã gán (kể cả từ selector) |
| `frame`,`frames` | `FrameRecord[]` | Khung đích và toàn bộ khung |
| `objectId` | string | Handle trong world của probe |
| `description` | string | Cho biên nhận và prompt |
| `via` | `'ref' \| 'semantic' \| 'selector'` | Cơ chế đã dùng (thêm `'selector'`) |

## Entity: RefRecord (`core/refs.ts`)

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `source` | `'ax' \| 'layout' \| 'selector'` | Thêm `'selector'` |
| `backendNodeId` | number | Danh tính nút; selector so lại trường này |

## Entity: ActionReceipt (`protocol/results.ts`)

| Trường | Kiểu | Ràng buộc |
|---|---|---|
| `targetMechanism` | `'ref' \| 'semantic' \| 'selector' \| 'point'` (tuỳ chọn) | Bắt buộc có cho hành động trên target (FR-006) |
| `mechanism` | `Mechanism` | Cơ chế nhập (không đổi) |

## Quy tắc kiểm tra (từ FR/SC)

- **V-T1**: `selector` khớp đúng một node; ngược lại lỗi có kiểu (FR-002, SC-001).
- **V-T2**: selector được tái kiểm tra ngay trước khi gửi; node khác → `TARGET_CHANGED` (FR-003).
- **V-T3**: point chỉ nhận cho model vision; ngược lại không có trong tool list (FR-004, SC-002).
- **V-T4**: point cần `lastShot` mới nhất; ngược lại lỗi có kiểu (FR-008).
- **V-T5**: phần tử dưới điểm được phân loại; submit/pay/delete hỏi như ref (FR-005).
- **V-T6**: mọi biên nhận nêu `targetMechanism` (FR-006, SC-003).
- **V-T7**: không quyền Chrome mới (FR-010, SC-005).
