# Skill

_Trang này sở hữu: hệ thống skill (hướng dẫn agent tự nạp)._

Skill là **hướng dẫn văn bản** bạn lưu cho agent, để nó tự nạp khi gặp việc phù hợp — hoặc để bạn tự chạy bằng `/`. Một skill có thể chỉ áp cho vài site (ví dụ `docs.google.com`).

## Hành vi người dùng thấy

- **Agent tự nạp**: ở đầu mỗi lượt chạy, agent thấy **tên và mô tả** của các skill đang bật và phù hợp với site hiện tại. Khi việc khớp mô tả, agent nạp phần **hướng dẫn** của skill rồi làm theo. Phần hướng dẫn không nằm sẵn trong prompt.
- **Bạn tự chạy**: gõ `/` trong bảng điều khiển. Skill có bật "tôi chạy được bằng /" hiện cùng các shortcut. Chọn một skill thì nó nằm trong khung nhập dưới dạng chip `/tên` có viền và **chờ bạn nhập thêm**; khi gửi, phần hướng dẫn đến agent cùng chữ bạn nhập, còn trong khung chat chỉ hiện chip và chữ đó, không hiện toàn bộ nội dung skill.
- **Theo site**: skill có **site** chỉ được nêu và nạp khi tab đang hoạt động thuộc site đó. Để trống site nghĩa là mọi site.
- **Settings → Skills**: tạo, sửa, bật/tắt, ghim và xoá skill; chọn skill có cho agent tự nạp và/hoặc bạn chạy bằng `/`; xem skill do bạn hay do agent tạo.
- **Agent đề xuất skill**: trong lúc làm việc, agent có thể đề xuất lưu một quy trình. Một thẻ xác nhận trong bảng điều khiển hiện tên, mô tả, site và phần hướng dẫn (khi cập nhật: diff trước/sau). Bạn đồng ý thì skill được lưu với nhãn **do agent tạo** và ở trạng thái **tắt**; bạn phải bật trong Settings → Skills thì agent mới nạp. Từ chối thì không có gì được lưu. Agent không bao giờ ghi đè âm thầm, và không đổi được tool hay quyền.
- **Skill kèm sẵn**: một số skill đi kèm tiện ích (nguồn **builtin**: `skill-authoring` cho mọi site — hướng dẫn agent cách tạo, sửa và cải thiện skill để học dần theo thời gian; `google-sheets` cho `docs.google.com`, và `google-colab` cho `colab.research.google.com`). Chúng được **gieo một lần** khi kho chưa có tên đó, **bật sẵn** và model-nạp; bạn sửa/tắt/xoá được như skill của mình, và chúng **không** bị ghi đè hay bật lại (đổi tên trong Settings cũng không kích hoạt gieo lại).

## Định dạng lưu

Skill lưu trong IndexedDB, mỗi mục là một tệp `SKILL.md` — **cùng định dạng với shortcut**:

- Front matter: `name`, `description`, `user-invocable`, `disable-model-invocation`, `site-scope` (danh sách hostname phân tách bằng dấu phẩy), và `metadata.nexora` cho trang bắt đầu, chế độ, model.
- Site dùng **cùng cách khoá với quy tắc Allow/Ask/Block** (bỏ `www.`, kèm port khi khác mặc định); một skill khớp khi tab đang hoạt động có đúng khoá đó.
- Tên: chữ thường, chữ số và dấu gạch nối, tối đa 64 ký tự.

## Hạn mức (nêu rõ khi vượt)

- Phần luôn-hiện: tối đa **20** skill và **6.000** ký tự; phần bị lược được nêu rõ.
- Mô tả trong prompt cắt ở **200** ký tự.
- Phần hướng dẫn khi nạp cắt ở **20.000** ký tự; phần bị cắt được nêu rõ.

## Skill không đổi gì ngoài hướng dẫn

- Skill **không** đổi danh sách tool của lượt chạy (giữ cache prompt), **không** đổi chế độ quyền, và **không** chạy script. Nó chỉ là văn xuôi.
- Phần hướng dẫn vào context trong khối `<skill>…</skill>`, ngang mức custom instructions, tách biệt với nội dung trang (dữ liệu).
- Nạp một skill đã bị xoá giữa lượt chạy trả lỗi có kiểu, không lỗi thầm.

## Giới hạn

- Skill do agent viết luôn cần bạn duyệt và mặc định **chưa hiệu lực**; nó không tự bật, không tự ghi đè skill của bạn, và không đổi tool/quyền.
- Nội dung agent gửi vượt hạn mức bị **cắt** (mô tả 1.024 ký tự, hướng dẫn 20.000 ký tự) và thẻ xác nhận nêu rõ.
- Cập nhật một skill có sẵn giữ nguyên nguồn, trạng thái bật/tắt, ghim và hai cờ gọi; chỉ văn bản thay đổi. Trùng tên thì không ghi đè: agent nhận lỗi và có thể đề xuất `update`.

## Liên quan

- [Phím tắt và prompt đã lưu](shortcuts.md)
- [Agent và bảng điều khiển bên cạnh](agent-and-side-panel.md)
- [Tài liệu Nexora](../README.md)
