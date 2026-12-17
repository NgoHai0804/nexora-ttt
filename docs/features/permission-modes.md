# Chế độ quyền

_Trang này sở hữu: mức độ agent được tự thay đổi, và quy tắc theo từng site._

Bạn quyết định agent được tự thay đổi bao nhiêu, và **không lời gọi nào của agent có thể thay đổi điều đó**.

## Hành vi người dùng thấy

- Bấm biểu tượng tia sét cạnh mic hoặc nhấn Ctrl+Shift+P (⌘⇧P trên Mac) để chuyển giữa Ask và Auto cho hội thoại hiện tại hoặc tiếp theo. Nút vẫn hiện khi ẩn mic. Lần đầu bật Auto, bạn sẽ thấy giải thích về quyền. Quy tắc Ask của từng site vẫn có hiệu lực và việc chạy mã trên trang luôn cần bạn xác nhận.
- **Đọc và di chuyển** (đọc trang, bấm liên kết, cuộn, chuyển tab) **không bao giờ hỏi**.
- **Một thao tác ghi được phát hiện** (nộp, gửi, xóa, tải lên):
  - hỏi bạn trước ở **chế độ Ask** (mặc định),
  - tự chạy ở **chế độ Auto**, hoặc trên một site bạn đã đặt thành **Allow**.
- Một site bạn đặt thành **Ask** sẽ hỏi trong **cả hai** chế độ.
- **Thanh toán, cấp quyền truy cập, nhập bí mật, hoặc hộp thoại `prompt` của trang** luôn là bước do **bạn** làm, ở mọi chế độ, và **không có nút Approve**.

## Giới hạn

- Việc phát hiện là **nỗ lực tốt nhất**; việc thực thi là **nghiêm ngặt**. Agent có thể không nhận ra mọi bước cần bạn; khi nó nhận ra, cài đặt của bạn luôn được áp dụng.
- Agent **có** script trang (công cụ `script`): mỗi lần chạy **luôn** hỏi bạn, ở mọi chế độ và mọi site, và **không** có nút "luôn cho phép". Agent **không có `devtools`** (CDP tùy ý).
- Trong [bảng thử](../developer-tooling/test-panel.md), lớp giữ chính sách `sensitive`: submit, pay và delete được xác nhận trước khi gửi, và script trang luôn được xác nhận.
- Nội dung trang được coi là **dữ liệu, không phải mệnh lệnh**; điều này giúp chống các trang tìm cách lừa agent (prompt injection), nhưng không có biện pháp nào là hoàn hảo. Hãy dùng những site bạn tin và theo dõi agent.

## Liên quan

- [Agent và bảng điều khiển bên cạnh](agent-and-side-panel.md)
- [Các bảo đảm của lớp](../browser-control/guarantees.md)
- [Viền sáng trên trang agent đang làm việc](working-indicator.md)
- [Tài liệu Nexora](../README.md)
