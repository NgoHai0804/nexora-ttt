# Ranh giới giữa lớp và agent

_Trang này sở hữu: cái gì thuộc lớp điều khiển trình duyệt và cái gì thuộc agent._

Kho tách rõ hai phần. Biết ranh giới này giúp bạn đặt thay đổi ở đúng chỗ.

## Thuộc về lớp điều khiển trình duyệt

- **Vòng đời phiên**, quản lý khung và ref.
- **Quan sát** trang (nhận biết phần tử, khung, văn bản) — chỉ đọc.
- **Tương tác** trên trang bằng lệnh CDP thô tới phiên của khung.
- **Báo cáo** kết quả: đã gửi input, trang phản ứng, trạng thái đã đạt.
- Việc **thực thi** giữ đúng [các bảo đảm](guarantees.md) của lớp.

Lớp là **tất định** và **không chứa model**.

## Thuộc về agent

- Vòng lặp agent, các hook, prompt và quản lý ngữ cảnh.
- Việc **gọi model** và chọn tool.
- Việc **quyết định mức độ tự thay đổi** dựa trên lựa chọn của người dùng (chế độ Ask/Auto và quy tắc theo site). Đây là điều người dùng quyết định, và **không lời gọi nào của agent thay đổi được**.
- Việc coi **nội dung trang là dữ liệu, không phải mệnh lệnh**.

## Cách hai phần nói chuyện

- Agent là **client trong cùng tiến trình** của lớp; hai phần chạy trong tiện ích, không qua bất kỳ giao tiếp ngoài nào.
- Agent chỉ dùng lớp qua **một cửa vào duy nhất** do lớp cung cấp.
- Khi agent cần một thứ mà lớp cố tình không làm (ví dụ sinh phán đoán bằng ngôn ngữ), phần đó nằm ở agent, **không** kéo model vào lớp.

## Liên quan

- [Tổng quan về lớp điều khiển trình duyệt](overview.md)
- [Các bảo đảm của lớp](guarantees.md)
- [Agent và bảng điều khiển bên cạnh](../features/agent-and-side-panel.md)
- [Chế độ quyền](../features/permission-modes.md)
- [Tài liệu Nanobrowser](../README.md)
