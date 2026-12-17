# Research: Điều khiển web có DOM và vùng đồ họa (012)

**Nguồn**: đọc mã hiện có (`src/agent/prompt.ts`, `src/browser-control/protocol/catalogue.ts`, `src/store/**`, `src/background/checks/eval*.ts`, `src/background/scenarios/set-w.ts`) + tài liệu công khai của Google Sheets/MDN canvas đã dẫn trong `spec.md`. Không có **NEEDS CLARIFICATION** sau làm rõ.

## R1. Đưa nội dung hướng dẫn vào đâu?

- **Quyết định**: Sửa **văn bản prompt** ở `src/agent/prompt.ts` (bullet `ROLE`, bullet `toolGuide`) và **mô tả tool** ở `src/browser-control/protocol/catalogue.ts`. Không thêm tool, không đổi schema.
- **Lý do**: Theo đúng khuôn spec 009; giữ "no model in the layer"; tận dụng cơ chế point đã có ở 008.
- **Phương án khác**: (a) thêm tool mới cho canvas — bác bỏ: không cần, point + screenshot đã đủ; (b) nhét mẹo Sheets/Colab vào prompt — bác bỏ: phình prompt, trái FR-04 (skill nạp theo nhu cầu).

## R2. Cơ chế skill mặc định (seed)

- **Quyết định**: Thêm nguồn `builtin` (`SkillSource`), hàm `ensureBuiltinSkills()` idempotent trong `src/store/skills.ts`, nội dung ở `src/store/default-skills.ts` (**bốn** skill: `google-sheets-read`/`-write`/`-advanced`/`google-colab`), `DB_VERSION` 2 → 3, gieo một lần, `enabled: true`, không ghi đè cùng tên. Gọi từ đường **sản phẩm** trong `src/extension/`.
- **Lý do**: Store hiện chỉ có `user`/`agent`; seed cần nguồn riêng để Settings phân biệt và để luật "không ghi đè" rõ ràng. Gọi từ `src/extension/` vì `entrypoints/` bị file-guard chặn.
- **Lý do tách nhỏ (bằng chứng thật)**: Bản skill cũ dùng thật có **33.604** / **20.011** ký tự — **vượt trần `BODY_CUT` = 20.000** nên bị cắt; hai tài liệu nâng cao **trùng nhau** (15.290 / 17.751) và **không có front matter** nên không phải `SKILL.md` hợp lệ. Một body khổng lồ vừa bị cắt vừa không định hướng ⇒ tách **bốn** skill nhỏ, mỗi việc một skill, **≤ trần còn biên**; gộp hai tài liệu trùng vào `-advanced`.
- **Phương án khác**: (a) seed qua `entrypoints/background.ts` — bác bỏ (file-guard); (b) giữ hai skill lớn — bác bỏ: vượt trần/cắt, khó chọn đúng; (c) để tắt sẵn — bác bỏ (người dùng đã chốt bật sẵn).

## R3. Bộ đo trước/sau

- **Quyết định**: Mở rộng **bộ eval thật** (`eval.ts`, `eval-tasks.ts`): mở rộng `RunFacts` với `images`/`actions`/`wrongTarget`/`repeats`/`toVerifiedMs`; thêm task fixture; báo **trung vị** theo nhóm; giữ chạy **tay**, không vào CI.
- **Lý do**: `RunFacts.calls` đã có tên + args ⇒ số ảnh = số call `screenshot`; `loopNotes` đã đếm lặp; `turns`/`ms` đã có. Không cần hạ tầng mới.
- **Phương án khác**: (a) harness mới ngoài eval — bác bỏ: trùng lặp; (b) chỉ báo cáo tay — bác bỏ (người dùng đã chốt code).

## R4. Ngưỡng nghiệm thu

- **Quyết định**: **Không-hồi-quy** (hoàn tất đúng ≥ baseline, 0 sai đích, 0 dispatch lặp) + **ngân sách ảnh cứng** (canvas 1 click = 2 ảnh; lai có DOM = 0 ảnh; DOM thuần = 0 ảnh).
- **Lý do**: Đo được, không phụ thuộc model; spec vốn nêu "giảm trung vị" như mục tiêu định hướng nên chỉ **báo** trung vị, không đặt % cứng.
- **Phương án khác**: % giảm cứng (≥10%) — bác bỏ: dễ fail dù hành vi đúng.

## R5. Fixtures

- **Quyết định**: Trang tĩnh `fixtures/pages/x-*.html` mô phỏng đủ các ca (Sheets hai sheet, Colab output cũ/ngắt, canvas 2D/WebGL, lai có DOM, overlay/chồng, DPR qua `--scale`).
- **Lý do**: `fixtures/pages/**` **được phép** sửa (file-guard); đúng khuôn set W của 008.
- **Phương án khác**: dùng website thật — bác bỏ: không tất định, không vào được verification.

## R7. Chống lặp

- **Quyết định**: **Luật toàn cục** trong `ROLE` (`src/agent/prompt.ts`): không lặp **call y hệt**; sau **một** lần không hiệu quả thì **quan sát lại**; vẫn không xong thì **báo chưa xác minh/bàn giao**. Mỗi skill kết thúc bằng **"Tình huống dừng"**. Thêm **eval tái hiện vòng lặp** (ngân sách lượt) và so trước/sau.
- **Lý do**: Phản hồi thực tế — agent dùng skill cũ **gọi lặp mà không ra kết quả** dù tác vụ đơn giản; đường đọc chính là `navigate` sang `gviz` nên mỗi lần đổi trang làm mới ref, cộng bẫy `edit#sheet=` → `gid=0`. Prompt/khôi phục hiện chỉ nói "quan sát trước khi lặp", **thiếu trần** nên không tự thoát.
- **Phương án khác**: (a) chỉ sửa nội dung skill — bác bỏ: luật cần **toàn cục** cho mọi site; (b) thêm chốt cứng ở lớp — bác bỏ: vượt phạm vi (lớp không có model; đã có cảnh báo lặp `loopNotes`).

## R6. Ranh giới không đổi

- **Quyết định**: Lớp điều khiển trình duyệt giữ nguyên bất biến; `AGENTS.md` là file chỉ maintainer sửa ⇒ nếu cần mô tả seed trong đó, **mở issue**, không tự sửa.
- **Lý do**: `file-guard.yml` + `CONTRIBUTING.md` chặn PR đổi `AGENTS.md`, `entrypoints/`, `fixtures/` gốc, manifest/quyền.
