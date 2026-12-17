# Nghiên cứu (Phase 0): Selector và point target

**Feature**: `specs/008-selector-point-targets` · **Ngày**: 2026-12-17

Phase 0 giải các điểm chưa chốt trong Technical Context. Mỗi mục: quyết định → lý do → phương án loại.

## R1 — Kênh phân giải selector

- **Quyết định**: CDP thô trên session của khung đích: `DOM.getDocument` (`pierce: false`) → `DOM.querySelectorAll({ nodeId, selector })`; `DOM.describeNode` để lấy `backendNodeId`.
- **Lý do**: đúng luật lớp ("Elements are never found through Puppeteer"; lệnh phần tử là CDP thô). Trả về **số node khớp**, nên khớp 0 và >1 thành lỗi có kiểu riêng. `pierce: false` khớp làm rõ 2026-12-17 (không xuyên shadow).
- **Loại**: `Runtime.evaluate('document.querySelectorAll(...)')` — vi phạm câu `AGENTS.md` "no selector-based evaluate", và chạy trong một JS world; Puppeteer `$`/`$$` — vi phạm ràng buộc; `DOM.performSearch` — tìm theo văn bản, không phải CSS.

## R2 — Danh tính khi tái kiểm tra selector

- **Quyết định**: mỗi lần revalidate (trước press và release) chạy lại truy vấn: vẫn đúng **một** node **và cùng `backendNodeId`**, cộng bước so AX identity đã có.
- **Lý do**: bất biến #1 (một danh tính) + #2 (đóng thì hỏng) + #3 (thử lại trước khi gửi).
- **Loại**: chỉ so AX identity — một node được tạo lại cùng role/name sẽ lọt; chỉ so chuỗi selector — trang có thể thêm node khớp thứ hai.

## R3 — Mốc toạ độ point

- **Quyết định**: ảnh chụp **gần nhất của tab** (`lastShot`: `origin`, `scale`, `cssWidth`, `cssHeight`, `actionSeq`, `loaders`). Point là CSS pixel của ảnh; toạ độ trang = `origin + point`; viewport = trang − scroll. Nhận khi `actionSeq` và `loaders` còn khớp ảnh.
- **Lý do**: khớp đúng thứ model đã nhìn (làm rõ 2026-12-17); DPR nằm trong `scale`; điều kiện mới-nhất khiến point lệch bị từ chối (fail closed, bất biến #7).
- **Loại**: CSS pixel của viewport hiện tại — có thể lệch với ảnh model đang nhìn; toạ độ trang trực tiếp — model không biết scroll.

## R4 — Gửi point khi không có node DOM

- **Quyết định**: một chuỗi chuột ở tầng toạ độ top-level trên session gốc, một lần gửi, có race dialog + cue; trước release, hit-test lại điểm và phân loại lại.
- **Lý do**: app canvas không có node; vẫn tôn trọng #3 (không gửi lại), #5 (ba kết quả báo riêng), #11 (phân loại trước khi kích hoạt).
- **Loại**: bắt buộc có node dưới điểm — phá đúng ca canvas; tự tạo một node thay thế — thay thế ngầm (vi phạm #4).

## R5 — Cơ chế target trong biên nhận

- **Quyết định**: thêm `ActionReceipt.targetMechanism: 'ref' | 'semantic' | 'selector' | 'point'`; `receiptLines` in nó.
- **Lý do**: FR-006 và bất biến #4 (nêu tên cơ chế, không thay thế ngầm).
- **Loại**: chỉ nhét vào chuỗi `target` — không máy đọc được, và ref/role/name hiện không phân biệt trong biên nhận.

## R6 — Cổng cấp selector/point

- **Quyết định**: `selector` luôn bật cho phiên agent; `vision` chỉ khi model có thị giác; ẩn biến thể point khỏi schema `target` khi `!vision`.
- **Lý do**: FR-004/FR-007 + làm rõ 2026-12-17; giống cách `screenshot` bị ẩn; danh sách tool cố định trong run nên prefix prompt vẫn cache.
- **Loại**: công tắc Settings cho selector/point — thêm UI chưa cần ở bản đầu.

## R7 — Quyền và kênh

- **Quyết định**: không thêm quyền Chrome; chỉ dùng `chrome.debugger` sẵn có.
- **Lý do**: FR-010.
- **Loại**: bất kỳ CDP qua WebSocket hay quyền mới — ngoài ràng buộc cố định của dự án.
