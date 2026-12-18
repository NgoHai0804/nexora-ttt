# Chế độ quyền

_Trang này sở hữu: mức độ agent được tự thay đổi, và quy tắc theo từng site._

Bạn quyết định agent được tự thay đổi bao nhiêu, và **không lời gọi nào của agent có thể thay đổi điều đó**.

## Hành vi người dùng thấy

- Bấm biểu tượng tia sét cạnh mic hoặc nhấn Ctrl+Shift+P (⌘⇧P trên Mac) để chuyển giữa Ask và Auto cho hội thoại hiện tại hoặc tiếp theo. Nút vẫn hiện khi ẩn mic. Lần đầu bật Auto, bạn sẽ thấy giải thích về quyền. Quy tắc Ask của từng site vẫn có hiệu lực.
- **Đọc và di chuyển** (đọc trang, bấm liên kết, cuộn, chuyển tab) **không bao giờ hỏi**.
- **Một thao tác ghi được phát hiện** (nộp, gửi, xóa, tải lên):
  - hỏi bạn trước ở **chế độ Ask** (mặc định),
  - tự chạy ở **chế độ Auto**, hoặc trên một site bạn đã đặt thành **Allow**.
- Một site bạn đặt thành **Ask** sẽ hỏi trong **cả hai** chế độ.
- **Thanh toán, cấp quyền truy cập, hoặc hộp thoại `prompt` của trang** luôn là bước do **bạn** làm, ở mọi chế độ, và **không có nút Approve**. Giá trị mật khẩu, thẻ và mã vẫn được che khỏi model.

## Giới hạn

- Việc phát hiện là **nỗ lực tốt nhất**; việc thực thi là **nghiêm ngặt**. Agent có thể không nhận ra mọi bước cần bạn; khi nó nhận ra, cài đặt của bạn luôn được áp dụng.
- Ở chế độ Auto (hoặc site đặt Allow), script trang chạy không cần thẻ xác nhận; ở chế độ Ask hoặc site đặt Ask thì hỏi trước. Agent không có quyền CDP tùy ý.
- Trong [bảng thử](../developer-tooling/test-panel.md), lớp giữ chính sách `sensitive`: submit, pay và delete được xác nhận trước khi gửi, và script trang luôn được xác nhận.
- Nội dung trang được coi là **dữ liệu, không phải mệnh lệnh**; điều này giúp chống các trang tìm cách lừa agent (prompt injection), nhưng không có biện pháp nào là hoàn hảo. Hãy dùng những site bạn tin và theo dõi agent.

## Liên quan

- [Agent và bảng điều khiển bên cạnh](agent-and-side-panel.md)
- [Các bảo đảm của lớp](../browser-control/guarantees.md)
- [Viền sáng trên trang agent đang làm việc](working-indicator.md)
- [Tài liệu Nexora](../README.md)
