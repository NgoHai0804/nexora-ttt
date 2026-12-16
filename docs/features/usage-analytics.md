# Thống kê ẩn danh

_Trang này sở hữu: thống kê ẩn danh, cách tắt và thẻ nhắc đánh giá._

Tiện ích gửi cho nhóm phát triển một lượng nhỏ dữ liệu **không có định danh**, để biết sản phẩm có hoạt động và được dùng thế nào. Cả hai loại đều **bật mặc định**, và bạn tắt được bất cứ lúc nào.

## Hành vi người dùng thấy

- **Số người dùng hằng ngày** (bật mặc định; tắt ở **Cài đặt → Dữ liệu → Số đếm ẩn danh hằng ngày**). Nhiều nhất mỗi ngày một lần: phiên bản, trình duyệt, ngôn ngữ các màn hình, tuần bạn cài đặt, và việc bạn có thiết lập model hay chạy tác vụ hoặc không.
- **Số đếm sử dụng** (bật trừ khi bạn tắt, ở trang chào mừng hoặc **Cài đặt → Dữ liệu → Giúp cải thiện Nanobrowser**). Nhiều nhất mỗi ngày một lần, các tổng số của một ngày đã qua về số tác vụ bắt đầu/chạy tiếp/kết thúc thế nào, độ dài và lượng văn bản model đọc, tool nào đã chạy và lỗi nào (dưới dạng mã cố định), loại nhà cung cấp và model, mức suy luận và chế độ đã dùng, model có nhìn được ảnh không, tần suất dùng các tính năng như đính kèm, phím tắt, giọng nói, và các thiết lập bạn đã chọn.
- **Thẻ đánh giá**: nếu bạn dùng tiện ích thường xuyên, tiện ích hiện một thẻ mời bạn đánh giá nó trên cửa hàng.

## Giới hạn

- **Không có định danh.** Số đếm hằng ngày không thể nối từ ngày này sang ngày khác, và số đếm sử dụng không nêu tên ai.
- Dữ liệu **không bao giờ** gồm các trang của bạn, các site bạn truy cập, tin nhắn, tệp, khóa API hay nội dung cài đặt của bạn.
- Dữ liệu được gửi tới **PostHog** (một dịch vụ phân tích, ở Hoa Kỳ); tiện ích yêu cầu PostHog không lưu địa chỉ IP, không suy ra vị trí và không tạo hồ sơ về bạn. Dữ liệu được giữ **một năm**.
- Tắt hai lựa chọn này bất cứ lúc nào; phần đã đếm mà chưa gửi sẽ bị xóa ngay.
- Tài liệu này tóm tắt; [PRIVACY.md](../../PRIVACY.md) là nguồn chính thức và chi tiết hơn.

## Liên quan

- [PRIVACY.md](../../PRIVACY.md)
- [Ngôn ngữ giao diện](interface-languages.md)
- [Tài liệu Nanobrowser](../README.md)
