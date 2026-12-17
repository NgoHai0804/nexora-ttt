# Agent và bảng điều khiển bên cạnh

_Trang này sở hữu: agent trong side panel và vòng lặp một hội thoại._

Bạn giao việc cho agent bằng ngôn ngữ tự nhiên trong bảng điều khiển bên cạnh (side panel). Agent đọc các trang, bấm, gõ và chuyển giữa các tab để hoàn thành công việc. Chỉ có **một bảng điều khiển dùng chung** cho mọi tab, và **một hội thoại duy nhất** cho cả trình duyệt: mở bảng điều khiển ở tab nào cũng thấy cùng hội thoại và cùng lịch sử.

## Hành vi người dùng thấy

- Lời cập nhật hiện ngay khi agent gửi. Mỗi thao tác xuất hiện khi bắt đầu, rồi cập nhật kết quả trên cùng một dòng. Bấm từng bước để xem chi tiết. Dòng trạng thái và thời gian chạy biến mất khi lượt kết thúc.
- Câu trả lời, câu hỏi, mục đích thao tác và mô tả kỹ năng của agent dùng Markdown đã lọc. Ảnh từ xa chỉ tải khi bạn bấm. Tên trang và đối tượng thao tác giữ nguyên văn.
- Với câu hỏi `ask_user`, bạn có thể chọn một hoặc nhiều gợi ý hoặc tự nhập. Dùng ↑/↓ để di chuyển, Space để chọn, Enter để xác nhận lựa chọn và Esc để bỏ qua. Nhiều nhãn được gửi theo thứ tự hiển thị, ngăn cách bằng dấu phẩy.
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

- **Không lặp lại một call y hệt**: khi một thao tác đã gửi mà trang không đổi, agent **quan sát lại trước**; sau một lần không hiệu quả, nếu vẫn không xong thì **dừng và báo phần chưa xác minh** (hoặc bàn giao) thay vì thử lại.
- `console` và `network` dùng để **chẩn đoán khi triệu chứng là lỗi ứng dụng hoặc tải dữ liệu**, không phải cho mọi thao tác không đổi DOM. `network` cho thấy vì sao một request thất bại; `resource` liệt kê tài nguyên của trang hoặc trả về một tài nguyên theo địa chỉ.
- **Trang vẽ bằng canvas/WebGL**: một node canvas có thể chứa nhiều đối tượng vẽ và bản thân ảnh không cho biết danh tính từng đối tượng. Khi một danh sách hay nhãn trong DOM định danh được đích (và kết quả), agent thao tác qua DOM (**0 ảnh**); khi chỉ hình ảnh thể hiện đích, agent thị giác dùng **ảnh mới nhất** và chọn theo toạ độ (CSS pixel của ảnh đó), rồi **xác minh lại bằng ảnh mới**. Hit-test trên canvas chỉ xác nhận **bề mặt**, không phải đối tượng.
- **Script** (chạy JavaScript cho việc tool DOM không làm được) **luôn hỏi người dùng trước mỗi lần chạy, ở mọi chế độ và mọi site, không có "always allow"**.
- Mục **Skills** chỉ xuất hiện khi có skill model-nạp đang bật; khi danh sách bị cắt hoặc lược bớt, prompt **nêu rõ** thay vì lược ngầm.

## Liên quan

- [Chế độ quyền](permission-modes.md)
- [Nhà cung cấp model](model-providers.md)
- [Ranh giới giữa lớp và agent](../browser-control/agent-boundary.md)
- [Tài liệu Nexora](../README.md)
