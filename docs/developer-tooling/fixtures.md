# Trang fixture và fixture server

_Trang này sở hữu: các trang kiểm thử tĩnh (fixture) và máy chủ fixture._

Các trang fixture là những trang web tĩnh dựng sẵn để kiểm thử lớp điều khiển trình duyệt và các kịch bản. Fixture server phục vụ những trang đó trên máy, kèm một model giả tương thích OpenAI để các kịch bản chạy mà không cần gọi model thật.

## Hành vi người dùng thấy

- Chạy `pnpm fixtures` để mở fixture server ở cổng **8787**, phục vụ trên `localhost`, `127.0.0.1` và `[::1]`.
- Server cung cấp các trang fixture tĩnh và một endpoint model tương thích OpenAI đóng vai trò model giả.
- Các kịch bản và kiểm tra tự động dùng những trang này làm môi trường chạy.

## Giới hạn

- Fixture là dữ liệu kiểm thử; chúng không phải trang thật và không đại diện cho mọi trang trên web.
- Model giả chỉ trả lời theo kịch bản; nó không phải model thật và không đánh giá chất lượng của agent.

## Liên quan

- [Các kiểm tra tự động](automated-checks.md)
- [Bảng thử (test panel)](test-panel.md)
- [Tài liệu Nanobrowser](../README.md)
