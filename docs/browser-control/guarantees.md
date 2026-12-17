# Các bảo đảm của lớp

_Trang này sở hữu: các bất biến (bảo đảm) của lớp điều khiển trình duyệt._

Đây là những bảo đảm lớp luôn giữ, với mọi thay đổi trong lớp. Chúng tồn tại để agent ở trên có thể tin vào lớp.

1. **Một danh tính.** Một thao tác tác động lên đúng nút mà agent đã được cho xem, được định địa chỉ bằng handle của trình duyệt cho nút đó. Selector target giữ điều này bằng cách chạy lại selector (vẫn đúng một nút, cùng nút) trước khi gửi; point target nêu tên cơ chế và phân loại phần tử dưới điểm trước khi gửi.
2. **Ref đóng lại thì hỏng.** Một ref chỉ hợp lệ cho tài liệu mà nó được nhìn thấy trong đó, và chỉ khi agent đã được cho xem nó. Nếu không, kết quả là một lỗi có kiểu, không phải một phỏng đoán.
3. **Thử lại trước khi gửi đi.** Một khi một sự kiện nhập đã được gửi, lớp không tự gửi thêm cái khác.
4. **Không thay thế ngầm.** Một nút khác hay một cơ chế khác được chọn theo quy tắc **trước** khi gửi đi, và được nêu tên trong biên nhận. Biên nhận nêu rõ cơ chế target (`ref`, `semantic`, `selector`, `point`).
5. **Ba kết quả, báo riêng.** Đã gửi input; trang có phản ứng; trạng thái mong đợi đã đạt.
6. **Quan sát là chỉ đọc.** Chụp trạng thái không làm thay đổi trang.
7. **Hỏng thì nói to.** Các lần chụp chỉ một phần và các lần bị cắt ngắn đều được nói rõ trong kết quả.
8. **Mọi thứ có hạn mức.** Mọi lệnh, mọi lần chờ và mọi danh sách đều có ngân sách. Lần chờ duy nhất không có đồng hồ là một xác nhận mà host để cho người dùng chờ; nó vẫn kết thúc khi Stop, khi tab đóng hoặc khi phiên kết thúc.
9. **Trạng thái là thứ vứt đi.** Việc service worker khởi động lại, gỡ debugger và một lần điều hướng đều hủy trạng thái của lớp một cách sạch sẽ.
10. **Không có model ở trong.** Bất cứ thứ gì cần LLM đều thuộc về agent phía trên.
11. **Hành động hệ trọng cần một con người.** Một hành động được phân loại là submit, pay hoặc delete sẽ không được gửi đi, và script trang do agent cung cấp cũng không chạy, cho tới khi chính sách của người dùng cho phép — trên một thẻ, hoặc bởi chế độ Auto hay một quy tắc site do người dùng đặt. Agent không thể tắt điều này.

## Liên quan

- [Tổng quan về lớp điều khiển trình duyệt](overview.md)
- [Ranh giới giữa lớp và agent](agent-boundary.md)
- [Chế độ quyền](../features/permission-modes.md)
- [Tài liệu Nexora](../README.md)
