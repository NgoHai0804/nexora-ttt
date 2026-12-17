# Contract: giao thức cho selector và point target

**Feature**: `specs/008-selector-point-targets` · **Ngày**: 2026-12-17

Hợp đồng này mô tả mặt giao thức mà lớp dành cho client (agent, và sau này là cầu MCP). Nó chỉ **mở** hai nhánh target đã khai báo; không thêm tool, không thêm kênh ngoài.

## Request — `target`

`TargetSchema` (union) đã có bốn nhánh; spec này làm cho hai nhánh cuối hoạt động:

```jsonc
// ref (ưu tiên mặc định)
{ "ref": "e12" }

// semantic
{ "role": "button", "name": "Delete", "nth": 0, "within": "e5" }

// selector (capability "selector")
{ "selector": "#save-draft" }

// point (capability "vision")
{ "x": 320, "y": 180 }   // CSS pixel của ảnh chụp gần nhất của tab
```

- Một request mang **đúng một** nhánh (`z.strictObject`).
- Nhánh thiếu capability → `CAPABILITY_DISABLED` ở tầng controller (không tới handler).

## Hợp đồng selector

- Phân giải bằng CDP thô trên session của **khung đích** (`DOM.querySelectorAll`); **không** xuyên shadow root, **không** Puppeteer.
- Chấp nhận **khi và chỉ khi** khớp đúng **một** node.
- Tái kiểm tra ngay trước mỗi lần gửi input: vẫn một node **và cùng danh tính**; nếu không, không gửi gì thêm.

| Tình huống | Kết quả |
|---|---|
| Khớp 1 node, không đổi | hành động gửi; `targetMechanism: "selector"` |
| Khớp 0 node | lỗi `NO_MATCH` |
| Khớp >1 node | lỗi `AMBIGUOUS_TARGET` |
| Node khớp đổi giữa chừng | lỗi `TARGET_CHANGED` |
| Khung đích không còn | lỗi `FRAME_DETACHED` |

## Hợp đồng point

- Toạ độ là **CSS pixel của ảnh chụp gần nhất của tab**; mốc là `origin`/`scale` của ảnh đó.
- Bắt buộc đã có ảnh chụp trong phiên **và** nó còn mới nhất (không hành động, không tài liệu mới kể từ đó).
- Phần tử dưới điểm được phân loại như với ref; không có node thì phân loại `none` nhưng vẫn gửi ở tầng toạ độ.

| Tình huống | Kết quả |
|---|---|
| Có ảnh gần nhất, điểm trong khung nhìn | gửi một lần; `targetMechanism: "point"` |
| Chưa có ảnh / ảnh cũ | lỗi `TARGET_CHANGED` ("take a new screenshot") |
| Điểm ngoài khung nhìn | lỗi `NOT_VISIBLE` |
| Điểm trên nút submit/pay/delete | xác nhận theo category như ref (có thể `USER_STEP`) |
| Không xác định được phần tử dưới điểm | gửi ở tầng toạ độ; biên nhận nêu rõ |

## Result — biên nhận

`ActionReceipt` thêm trường tuỳ chọn:

```jsonc
{
  "action": "click",
  "target": "...",
  "mechanism": "pointer",          // cơ chế nhập (không đổi)
  "targetMechanism": "selector",   // MỚI: ref | semantic | selector | point
  "dispatched": true,
  "effect": { "verdict": "changed", "signals": [] }
}
```

- `targetMechanism` bắt buộc cho hành động trên một target (FR-006). `receiptLines` in nó ngay sau `mechanism`.
- Biên nhận không thay thế ngầm: không có nhánh nào tự đổi từ selector/point sang ref (bất biến #4).

## Capability

| Capability | Phiên agent | Ý nghĩa |
|---|---|---|
| `selector` | luôn bật | Cho phép nhánh `selector` |
| `vision` | chỉ khi model có thị giác | Cho phép nhánh `point` và tool `screenshot` |
| `devtools` | luôn tắt | Không đổi |

- Khi `vision` tắt, biến thể `point` bị **bỏ khỏi JSON Schema** của `target` mà model thấy (FR-004).

## Bảo đảm hành vi

- Thứ tự cố định: resolve (và tái kiểm tra) → actionability (selector dùng chung; point hit-test) → gate xác nhận → dispatch **một lần** → biên nhận.
- Mọi lỗi sau khi đã gửi mang `delivered` đúng; không tự gửi lại (bất biến #3).
- Không thêm quyền Chrome; chỉ `chrome.debugger` sẵn có (FR-010).
