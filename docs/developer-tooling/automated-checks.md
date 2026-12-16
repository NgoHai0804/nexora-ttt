# Các kiểm tra tự động

_Trang này sở hữu: các kiểm tra tự động và các bộ kịch bản của kho._

Các kiểm tra tự động chạy lớp và phần tiện ích trong một bản Chrome thật, không có cửa sổ, để xác nhận hành vi bằng chứng thay vì bằng suy đoán. Chúng dùng các trang [fixture](fixtures.md) và model giả.

## Hành vi người dùng thấy

- Chạy `pnpm autorun <check>[,<check>...]` để chạy một hoặc nhiều kiểm tra theo tên.
- Có các tùy chọn: `--args <json>`, `--scale <n>` (mô phỏng màn hình Retina) và `--product-permissions` (dựng bản có đúng danh sách quyền của sản phẩm, cho kiểm tra `without-permissions`).
- Autorun dựng một bản tiện ích riêng vào `.output/autorun`, khởi động fixture server và Chrome for Testing ở chế độ headless, rồi in báo cáo.
- Kết quả ghi vào `fixtures/.results/`.
- Chạy `pnpm autorun permission-warnings` để kiểm tra rằng manifest của sản phẩm không thêm cảnh báo cài đặt nào so với bản trước — chạy trước mỗi lần phát hành.

## Giới hạn

- Chrome for Testing phải được cài trước, bằng `pnpm install-chrome`. Autorun chỉ khởi động bản được ghi nhận là stable (hoặc bản ở biến `CHROME_PATH`).
- Mọi lần khởi động Chrome for Testing đều truyền `--use-mock-keychain`; nó không bao giờ chạm tới Keychain thật của máy.
- Các kiểm tra trình duyệt và các kiểm tra gọi model thật **không chạy trong CI**. Chúng được chạy bằng tay: trước một lần merge có đụng tới phần chúng phủ, và trước mỗi lần phát hành.
- Trong CI chỉ có `pnpm prettier --check`, `pnpm lint`, `pnpm type-check`, `pnpm test` và `pnpm build` chạy.

## Liên quan

- [Trang fixture và fixture server](fixtures.md)
- [Bảng thử (test panel)](test-panel.md)
- [Ranh giới giữa lớp và agent](../browser-control/agent-boundary.md)
- [Tài liệu Nanobrowser](../README.md)
