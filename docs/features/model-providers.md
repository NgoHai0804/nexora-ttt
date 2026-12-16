# Nhà cung cấp model

_Trang này sở hữu: các nhà cung cấp model và cách cung cấp khóa API._

Agent chạy trên model bạn chọn. Bạn có thể dùng model trên đám mây hoặc model chạy trên chính máy mình, và đổi bất cứ lúc nào.

## Hành vi người dùng thấy

- Kết nối một nhà cung cấp trên đám mây hoặc một model cục bộ.
- Bạn **tự cung cấp khóa API** của mình.
- Chọn model, và mức suy luận (reasoning effort), cho từng hội thoại; phần cài đặt giữ giá trị mặc định.
- Model có khả năng nhìn ảnh (vision) còn có thể chụp màn hình trang và đọc ảnh bạn đính kèm.
- Một chức năng trong cài đặt kiểm tra từng model và đánh dấu những model **không dùng được** vì không hỗ trợ gọi tool.

## Giới hạn

- Một model **phải hỗ trợ gọi tool** thì mới dùng được với agent.
- Khóa API được lưu cục bộ trong trình duyệt và **chỉ được gửi tới đúng nhà cung cấp của nó**; khóa không bao giờ nằm trong bản xuất hay trong log.
- **Không có phân tầng model.** Mọi model đều nhận cùng một agent và cùng bộ tool; chỉ model có khả năng nhìn ảnh mới có thêm tool chụp màn hình.
- Model cục bộ cần một cửa sổ ngữ cảnh đủ lớn (khuyến nghị từ 16k token trở lên) và cần cấu hình cho phép tiện ích gọi tới (ví dụ `OLLAMA_ORIGINS` với Ollama, bật CORS với LM Studio).
- Nhập liệu bằng giọng nói dùng model giọng nói của OpenAI hoặc Google, xem [Nhập liệu bằng giọng nói](voice-input.md).
- Dữ liệu bạn gửi cho nhà cung cấp do chính sách riêng của họ quy định; xem [PRIVACY.md](../../PRIVACY.md).

## Liên quan

- [Agent và bảng điều khiển bên cạnh](agent-and-side-panel.md)
- [Nhập liệu bằng giọng nói](voice-input.md)
- [PRIVACY.md](../../PRIVACY.md)
- [Tài liệu Nanobrowser](../README.md)
