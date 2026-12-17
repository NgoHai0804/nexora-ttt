# Tổng quan về lớp điều khiển trình duyệt

_Trang này sở hữu: lớp điều khiển trình duyệt làm gì và không làm gì._

Lớp điều khiển trình duyệt là một lớp **tất định**: nó quan sát một trang, thao tác trên trang và báo lại điều gì đã xảy ra. Vì không có AI model trong lớp, cùng một đầu vào luôn cho cùng một kết quả. Agent chạy phía trên lớp này.

## Hành vi

- **Quan sát**: đọc trạng thái của trang (phần tử, khung, văn bản) mà không làm thay đổi trang. Khi agent hỏi, lớp cũng đọc **console** (log và exception gần đây), **network** (request gần đây và body của một response) và **resource** (cây tài nguyên của trang và nội dung một tài nguyên); đây là dữ liệu chỉ-đọc, có hạn mức, bị dọn khi gỡ debugger hoặc đóng tab.
- **Thao tác**: gửi thao tác thật tới trang, dựa trên **danh tính của phần tử** mà agent đã được cho xem.
- **Báo cáo**: nói rõ ba điều tách biệt — thao tác đã được gửi đi chưa, trang có phản ứng không, và trạng thái mong đợi đã đạt được chưa.

## Lớp **không** làm gì

- Không chạy như một công cụ độc lập: **không** có CLI, không có daemon, không có socket riêng, không có việc tự mở hay tự gắn vào trình duyệt, và **không** có CDP từ xa.
- **Không có model** trong lớp. Mọi thứ cần LLM đều thuộc về agent phía trên.
- Lớp là một phần của tiện ích Chrome; ứng dụng bên ngoài sẽ dùng nó qua một **cầu nối MCP trong tương lai**, và chỉ qua cách đó. Hiện tại chưa có cầu nối đó.

## Vài nét về cách lớp chạm tới trình duyệt (dành cho lập trình viên)

- Lớp chạm tới CDP **chỉ qua `chrome.debugger`**.
- **Puppeteer** đóng vai trò quản lý khung: nó phát hiện các khung, kể cả iframe nằm ngoài tiến trình, và theo dõi phiên và điều hướng của chúng. Lớp không tự dựng một sổ đăng ký khung hay phiên song song từ các sự kiện CDP.
- **Phần tử không bao giờ được tìm bằng Puppeteer**: không bấm `ElementHandle`, không `evaluate` theo selector. **Selector target** được phép: phân giải bằng CDP thô (`DOM.querySelectorAll` trên tài liệu của khung đích), chỉ nhận khi khớp đúng một nút và được tái kiểm tra trước khi gửi; không xuyên shadow root. **Point target** (toạ độ là CSS pixel của ảnh chụp gần nhất) chỉ dành cho model có thị giác; phần tử dưới điểm được phân loại như với ref. Các lệnh trên phần tử là lệnh CDP thô, gửi tới phiên của khung mà Puppeteer báo về. Một node canvas có thể chứa **nhiều đối tượng vẽ**; hit-test trả về node canvas chỉ xác nhận **bề mặt nhận sự kiện**, không phải danh tính của từng đối tượng.
- Mọi lệnh, mọi lần chờ và mọi danh sách đều có **hạn mức**; việc chụp trạng thái là **chỉ đọc**; khi chỉ chụp được một phần hoặc bị cắt ngắn, kết quả **nói rõ** điều đó thay vì im lặng.

## Liên quan

- [Các bảo đảm của lớp](guarantees.md)
- [Ranh giới giữa lớp và agent](agent-boundary.md)
- [Bảng thử (test panel)](../developer-tooling/test-panel.md)
- [Tài liệu Nexora](../README.md)
