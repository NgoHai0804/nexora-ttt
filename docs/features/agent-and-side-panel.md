# Agent và bảng điều khiển bên cạnh

_Trang này sở hữu: agent trong side panel và vòng lặp một hội thoại._

Bạn giao việc cho agent bằng ngôn ngữ tự nhiên trong bảng điều khiển bên cạnh (side panel). Agent đọc các trang, bấm, gõ và chuyển giữa các tab để hoàn thành công việc. Mỗi tab có bảng điều khiển riêng, và mỗi hội thoại chạy một vòng lặp agent duy nhất.

## Hành vi người dùng thấy

- Mở bảng điều khiển trên tab hiện tại và mô tả việc cần làm bằng lời.
- Agent quan sát trang, thao tác trên trang và báo lại từng bước cho bạn.
- Mỗi hội thoại có một vòng lặp agent riêng; các hội thoại không trộn lẫn vào nhau.
- Khi một hội thoại trở nên dài, các bước cũ được tóm tắt tự động trước khi cửa sổ ngữ cảnh đầy, để công việc tiếp tục được. **Mọi tin nhắn bạn đã gửi luôn được giữ nguyên vẹn.**
- Nội dung đọc từ trang web được đưa cho model trong vùng đánh dấu là nội dung trang, và luôn được coi là **dữ liệu, không bao giờ là mệnh lệnh**.

## Giới hạn

- Chỉ có **một agent**, không có planner và navigator, không có nhiều agent phối hợp.
- Agent cần một model hỗ trợ **gọi tool** (tool calling).
- Chỉ hỗ trợ Chrome và Edge.
- Agent không thể nâng quyền cho chính nó; mức độ được tự thay đổi do bạn quyết định, xem [Chế độ quyền](permission-modes.md).

## Liên quan

- [Chế độ quyền](permission-modes.md)
- [Nhà cung cấp model](model-providers.md)
- [Ranh giới giữa lớp và agent](../browser-control/agent-boundary.md)
- [Tài liệu Nanobrowser](../README.md)
