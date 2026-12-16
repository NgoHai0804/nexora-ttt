# Bảng thử (test panel)

_Trang này sở hữu: bảng thử của lớp điều khiển trình duyệt._

Bảng thử là một entrypoint **chỉ dành cho lập trình viên** để chạy lớp điều khiển trình duyệt bằng tay trên một tab. Nó cho phép bạn gửi lệnh trực tiếp tới lớp và xem lớp trả về gì, mà không cần tới agent hay side panel.

## Hành vi người dùng thấy

- Bảng thử mở trên tab hiện tại bằng lệnh `open-test-panel`.
- Lệnh này **không được gán phím sẵn**. Bạn tự gán trong `chrome://extensions/shortcuts`, rồi bấm phím đó để mở bảng thử.
- Trong bảng thử bạn chạy được các thao tác của lớp (quan sát trang, bấm, gõ, chờ…) và đọc kết quả một cách trực tiếp.

## Giới hạn

- Đây là công cụ phát triển, **không phải** một phần giao diện cho người dùng cuối.
- Trong bảng thử, lớp giữ **chính sách `sensitive`**: các hành động submit, pay và delete, cùng mọi đoạn script trang, đều được xác nhận trước khi gửi đi.
- Bảng thử vẫn dùng cùng lớp mà sản phẩm dùng; nó không phải một lớp riêng.

## Liên quan

- [Tổng quan về lớp điều khiển trình duyệt](../browser-control/overview.md)
- [Các kiểm tra tự động](automated-checks.md)
- [Tài liệu Nanobrowser](../README.md)
