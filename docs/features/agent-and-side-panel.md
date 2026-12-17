# Agent và bảng điều khiển bên cạnh

_Trang này sở hữu: agent trong side panel và vòng lặp một hội thoại._

Bạn giao việc cho agent bằng ngôn ngữ tự nhiên trong bảng điều khiển bên cạnh (side panel). Agent đọc các trang, bấm, gõ và chuyển giữa các tab để hoàn thành công việc. Chỉ có **một bảng điều khiển dùng chung** cho mọi tab, và **một hội thoại duy nhất** cho cả trình duyệt: mở bảng điều khiển ở tab nào cũng thấy cùng hội thoại và cùng lịch sử.

## Hành vi người dùng thấy

- Mở bảng điều khiển và mô tả việc cần làm bằng lời.
- Agent đọc và thao tác được trên **mọi tab http/https đang mở ở mọi cửa sổ** (trừ tab thuộc site bạn đã chặn, và tab bạn chọn "bỏ điều khiển"), không cần chia sẻ hay gộp nhóm tab nào.
- **Một hội thoại duy nhất**: mọi tab dùng chung lịch sử; đóng bảng điều khiển ở một tab thì đóng ở mọi tab, nhưng hội thoại và công việc đang chạy vẫn tiếp tục.
- Trong bảng điều khiển có **danh sách các trang đang trong phạm vi điều khiển**: mỗi dòng có nút chuyển đến tab đó, nút bỏ/bật lại điều khiển, và một **công tắc tự động chuyển** để trình duyệt đi theo tab agent đang thao tác.
- Khi một hội thoại trở nên dài, các bước cũ được tóm tắt tự động trước khi cửa sổ ngữ cảnh đầy, để công việc tiếp tục được. **Mọi tin nhắn bạn đã gửi luôn được giữ nguyên vẹn.**
- Nội dung đọc từ trang web được đưa cho model trong vùng đánh dấu là nội dung trang, và luôn được coi là **dữ liệu, không bao giờ là mệnh lệnh**.

## Giới hạn

- Chỉ có **một agent**, không có planner và navigator, không có nhiều agent phối hợp.
- Không dùng **tab group**; việc bạn tự nhóm tab trong Chrome không ảnh hưởng đến agent.
- Agent cần một model hỗ trợ **gọi tool** (tool calling).
- Chỉ hỗ trợ Chrome và Edge.
- Việc mở bảng điều khiển ngoài một cú bấm của bạn có thể bị Chrome từ chối; công tắc tự động chuyển vì vậy có thể chỉ chuyển tab mà không mở được bảng điều khiển ở cửa sổ khác.
- Agent không thể nâng quyền cho chính nó; mức độ được tự thay đổi do bạn quyết định, xem [Chế độ quyền](permission-modes.md).

## Hướng dẫn cho agent (prompt)

Prompt hệ thống của agent mô tả tool **có điều kiện**: chỉ tool đang có trong lượt chạy mới được nhắc (ví dụ không nhắc loại target chỉ dành cho thị giác khi model không có thị giác).

- `console` và `network` dùng để **chẩn đoán khi một thao tác đã gửi mà trang không phản ứng**: đọc chúng **trước khi lặp lại** thao tác, để tách "đã gửi" khỏi "trang phản ứng". `network` cho thấy vì sao một request thất bại; `resource` liệt kê tài nguyên của trang hoặc trả về một tài nguyên theo địa chỉ.
- **Script** (chạy JavaScript cho việc tool DOM không làm được) **luôn hỏi người dùng trước mỗi lần chạy, ở mọi chế độ và mọi site, không có "always allow"**.
- Mục **Skills** chỉ xuất hiện khi có skill model-nạp đang bật; khi danh sách bị cắt hoặc lược bớt, prompt **nêu rõ** thay vì lược ngầm.

## Liên quan

- [Chế độ quyền](permission-modes.md)
- [Nhà cung cấp model](model-providers.md)
- [Ranh giới giữa lớp và agent](../browser-control/agent-boundary.md)
- [Tài liệu Nexora](../README.md)
