# Script trang cho agent

_Trang này sở hữu: công cụ `script` — khi nào agent chạy JavaScript trong trang, và giới hạn của nó._

Có những việc các công cụ DOM không làm được: đọc một giá trị trong state riêng của ứng dụng, gọi một hàm của chính ứng dụng, hay điền dữ liệu vào một ô vẽ trên canvas. Với những việc đó, agent có thể viết một đoạn JavaScript và chạy trong trang.

## Hành vi người dùng thấy

- **Auto chạy luôn, Ask mới hỏi.** Ở chế độ Auto (hoặc site đặt Allow), script chạy mà không hiện thẻ; ở chế độ Ask hoặc site đặt Ask, thẻ hiện **nội dung script**, **world** và **tab/khung đích** trước khi chạy. Thẻ **không có nút "luôn cho phép"**.
- Agent chọn một trong hai **world**:
  - `isolated` (mặc định): chạy tách khỏi JavaScript của trang, nên **không thấy** biến/hàm riêng của trang, nhưng vẫn thao tác được DOM.
  - `main`: chạy như chính script của trang, nên **thấy** biến/hàm của trang — và có thể thay đổi trang.
- Bạn từ chối thì script **không chạy**; agent biết là bị từ chối và không tự thử đường vòng.

## Giới hạn

- Script bị **chặn thời gian** (mặc định 5 giây, tối đa 30 giây). Quá hạn thì Chrome **dừng** đoạn script, và kết quả nói rõ.
- Khi bạn bấm **Stop**, lớp **ngừng chờ** và gỡ debugger khỏi tab ngay; lần gọi sau tự gắn lại. Chrome không cho tiện ích dừng sớm một đoạn script đang chạy, nên một vòng lặp vô hạn vẫn chạy tới hạn của nó (tối đa 5 giây mặc định) rồi tự dừng.
- Kết quả bị **chặn kích thước** (mặc định 20.000 ký tự, tối đa 200.000). Khi bị cắt, kết quả nói rõ.
- Chỉ dữ liệu **JSON-serializable** được trả về. Hàm, DOM node, vòng lặp và giá trị quá sâu được thay bằng nhãn và được liệt kê là phần bỏ.
- Script ném lỗi thì lỗi được trả về như **kết quả** (thông điệp và stack), không phải lỗi của lớp.
- Kết quả được **che bí mật đã biết** và được đưa cho model trong **ranh giới nội dung trang**, như mọi nội dung đọc từ trang.
- Script chạy trên **session CDP của khung đích**, nên không phụ thuộc CSP của trang. Khung đích là khung chính, hoặc khung của một `ref` từ lần quan sát gần nhất.
- Agent **không có `devtools`**: không gửi được lệnh CDP tùy ý, chỉ có script qua công cụ này.

## Liên quan

- [Chế độ quyền](permission-modes.md)
- [Các bảo đảm của lớp](../browser-control/guarantees.md)
- [Agent và bảng điều khiển bên cạnh](agent-and-side-panel.md)
- [Tài liệu Nexora](../README.md)
