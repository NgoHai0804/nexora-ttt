# Tài liệu Nexora

_Trang này: điểm vào của thư mục tài liệu. Nó sở hữu mục đích sản phẩm, các nhóm độc giả, ghi chú ngôn ngữ và mục lục._

Nexora là một tiện ích mở rộng Chrome mã nguồn mở: một AI agent làm việc ngay trong trình duyệt của bạn. Bạn giao việc bằng ngôn ngữ tự nhiên trong bảng điều khiển bên cạnh (side panel); agent đọc trang, bấm, gõ và chuyển giữa các tab để hoàn thành công việc. Bạn quyết định mức độ agent được tự thay đổi mọi thứ, và agent hỏi bạn trước khi nộp, gửi, xóa hoặc tải lên bất cứ thứ gì.

Kho này gồm hai phần chính:

- **Phần tiện ích** mà người dùng chạy: bảng điều khiển bên cạnh, một agent duy nhất, các nhà cung cấp model và những tính năng quanh chúng.
- **Lớp điều khiển trình duyệt** (browser control layer): một lớp tất định quan sát trang, thao tác trên trang và báo lại điều gì đã xảy ra. Agent chạy phía trên lớp này.

## Dành cho ai

- **Người mới và người đóng góp** mới mở kho lần đầu, muốn biết sản phẩm làm gì mà không phải đọc mã nguồn → bắt đầu từ mục lục bên dưới.
- **Người dùng tiện ích** muốn biết một tính năng cụ thể hành xử thế nào và giới hạn của nó → xem nhóm **Tính năng sản phẩm**.
- **Lập trình viên** sẽ sửa hoặc xây dựng trên lớp điều khiển trình duyệt → xem nhóm **Lớp điều khiển trình duyệt**.

## Ngôn ngữ

Thư mục tài liệu này viết bằng **tiếng Việt**. Các trang gốc của kho (README, CONTRIBUTING, PRIVACY, SECURITY, AGENTS) viết bằng tiếng Anh và vẫn là nguồn chính thức cho những nội dung đó.

## Mục lục

### Tính năng sản phẩm

- [Agent và bảng điều khiển bên cạnh](features/agent-and-side-panel.md)
- [Nhà cung cấp model](features/model-providers.md)
- [Chế độ quyền](features/permission-modes.md)
- [Script trang cho agent](features/page-script.md)
- [Phím tắt](features/shortcuts.md)
- [Skill](features/skills.md)
- [Tệp đính kèm và tải lên trang](features/attachments-and-uploads.md)
- [Tệp đã lưu](features/saved-files.md)
- [Nhập liệu bằng giọng nói](features/voice-input.md)
- [Ngôn ngữ giao diện](features/interface-languages.md)
- [Viền sáng trên trang agent đang làm việc](features/working-indicator.md)
- [Thống kê ẩn danh](features/usage-analytics.md)

### Lớp điều khiển trình duyệt

- [Tổng quan về lớp điều khiển trình duyệt](browser-control/overview.md)
- [Các bảo đảm của lớp](browser-control/guarantees.md)
- [Ranh giới giữa lớp và agent](browser-control/agent-boundary.md)

### Công cụ cho lập trình viên

- [Bảng thử (test panel)](developer-tooling/test-panel.md)
- [Trang fixture và fixture server](developer-tooling/fixtures.md)
- [Các kiểm tra tự động](developer-tooling/automated-checks.md)

### Không thuộc bản phát hành đầu tiên

- [Danh sách những thứ chưa có trong bản phát hành đầu tiên](out-of-scope.md)

## Các trang gốc của kho

Những nội dung dưới đây do các trang gốc sở hữu; tài liệu này chỉ liên kết chứ không nhắc lại:

- [README.md](../README.md) — giới thiệu, tính năng chính, cách cài đặt và xây dựng.
- [CONTRIBUTING.md](../CONTRIBUTING.md) — quy tắc đóng góp và những tệp một pull request không được thay đổi.
- [PRIVACY.md](../PRIVACY.md) — dữ liệu nào rời khỏi trình duyệt và đi đâu.
- [SECURITY.md](../SECURITY.md) — cách báo cáo lỗ hổng bảo mật.
- [AGENTS.md](../AGENTS.md) — quy tắc thiết kế, cách kho được tổ chức và cách làm việc.
