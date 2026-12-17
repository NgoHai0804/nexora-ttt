# Implementation Plan: Cập nhật hướng dẫn tool và system prompt cho agent

**Feature**: `specs/009-agent-tool-guidance/spec.md` · **Branch**: `009-agent-tool-guidance`
**Ngày**: 2026-12-17 · **Phụ thuộc**: `specs/004-console-network-resource`, `specs/005-skills-system`/`006-agent-authored-skills`, `specs/007-page-script`, `specs/008-selector-point-targets`. Chạy **sau cùng** vì mô tả chúng trong prompt.

## 0. Hiện trạng (đo được, không suy đoán)

Prompt agent được dựng ở `src/agent/prompt.ts:agentSystemPrompt`:

`ROLE` (2.488 ký tự) + `CONTRACT` (1.177) + `PERMISSIONS` (679) + `toolGuide(tools)` + mục `## Skills` (nếu có skill model-nạp) + `## The user's custom instructions` (nếu có) + `## Language`.

- Được gọi từ `src/extension/run-manager.ts:1251` và `:1413` (prod), cùng các kịch bản/check (`src/background/scenarios/set-s.ts`, `set-t.ts`, `src/background/checks/eval.ts`).
- `toolGuide` (`src/agent/prompt.ts:75`) **chỉ** có bullet cho `find`, `read`, `fill_form`, `ask_user`, `click`; **thiếu** `console`, `network`, `resource`, `script`. Đây là phần chính spec 009 yêu cầu.
- Mục `## Skills` **đã có** từ 005: `skillsSection` (`src/agent/skills.ts:46`) trả `''` khi danh sách rỗng, và `agentSystemPrompt` chỉ chèn khi khác rỗng. Nguồn là `summarizeSkills(modelSkills(await listSkills(), site))` ở run-manager ⇒ chỉ skill **đang bật + model-nạp** mới vào prompt. Vậy US2 là **xác nhận + bổ sung test**, không viết lại.
- `SUMMARY_SYSTEM` (`src/agent/compaction.ts:383`) là chuỗi cố định, không phụ thuộc danh sách tool ⇒ **không đổi**.

## Constitution Check

`.specify/memory/constitution.md` vẫn là **mẫu chưa điền** (`[PROJECT_NAME]`, `[PRINCIPLE_1_NAME]`…): không có nguyên tắc đã ratified để kiểm. Ràng buộc dự án thực tế nằm ở `AGENTS.md`; spec 009 **không đổi** bất biến nào (chỉ đổi văn bản prompt), nên không có vi phạm cần lý giải. Không có bảng Complexity Tracking.

## 1. Quyết định đã chốt

1. **Phạm vi**: chỉ sửa văn bản prompt trong `src/agent/prompt.ts`. **Không** thêm tool, **không** đổi schema, **không** đổi quyền Chrome, **không** đổi danh sách tool của một run.
2. **`toolGuide` — bullet có điều kiện** (giữ nguyên style `has(t)` hiện có, mỗi bullet chỉ xuất hiện khi tool **đang có mặt trong run**):
   - `console`: đọc log/cảnh báo/lỗi và exception gần đây của tab; **khi một thao tác đã gửi mà trang không phản ứng**, đọc `console` (và `network`) **trước khi lặp lại** thao tác.
   - `network`: đọc request/response gần đây (hoặc body của một response) để **thấy vì sao một request thất bại**.
   - `resource`: liệt kê tài nguyên của trang (document, script, stylesheet, ảnh) hoặc đọc nội dung một tài nguyên theo địa chỉ.
   - `script`: chạy JavaScript cho việc tool DOM **không** làm được (đọc state của app, gọi hàm của nó, điều khiển canvas); **mỗi lần chạy đều hỏi người dùng, ở mọi chế độ, không có "always allow"**.
   Điều này thỏa FR-001/FR-004 và FR-006 (không nhắc tool vắng, ví dụ `point`/`screenshot` khi model không vision — chúng không nằm trong `tools` nên không có bullet).
3. **`ROLE` (mục "How to work")**: thêm 1 bullet chẩn đoán — tách "đã gửi" khỏi "trang phản ứng": khi thao tác không có hiệu quả mong đợi, đọc `console`/`network` **trước khi lặp lại** (lặp click có thể lặp tác dụng), và **cân nhắc `script`** khi tool DOM không đủ, biết nó luôn xác nhận (FR-004, FR-003).
4. **`PERMISSIONS`**: thêm 1 câu — chạy **page script** luôn là bước người dùng xác nhận, **mọi chế độ và mọi site**, **không "always allow"**; agent không được kỳ vọng nó chạy tự động (FR-003). `CONTRACT` và `## Language` **giữ nguyên từng chữ** (FR-007).
5. **Mục `## Skills` (US2/FR-002)**: giữ nguyên cơ chế hiện có (vắng khi không có skill model-nạp). Chỉ bổ sung test xác nhận; **không** đổi `skillsSection`/`agentSystemPrompt` trừ khi test phát hiện sai.
6. **`SUMMARY_SYSTEM`**: **không đổi** (không liệt kê tool).
7. **Hạn mức prompt (FR-005/SC-003) — chốt ở plan**: prompt là **hữu hạn** vì mọi phần đều có hạn mức (Skills cắt theo `summarizeSkills`, custom 1.500). Đặt hai trần đo được:
   - **Base**: `ROLE + CONTRACT + PERMISSIONS + toolGuide(mọi tool của run)` ≤ **6.000 ký tự**.
   - **Đầy đủ**: prompt trên + Skills tối đa + custom-instructions 1.500 ≤ **15.000 ký tự** (≈ 3.750 token ở 4 ký tự/token).
   Test đo và khẳng định hai trần này; khi phần Skills bị cắt, `skillsSection` đã **nêu rõ** ("… were left out" / "cut short") — không lược ngầm.
   > **Sửa đổi (2026-12-17)**: trần đầy đủ ban đầu là 8.500 là **bất khả thi** với hạn mức skill đã có (`SUMMARY_CHARS_MAX = 6.000` trong `src/store/skills.ts` cho phép mục `## Skills` ~5.500 ký tự). Số đo thực tế sau khi thêm hướng dẫn: base **5.993**; đầy đủ ở cấu hình **Skills tối đa** (20 skill, tên 64 ký tự, mô tả 200 ký tự, site scope đưa tổng summary tới `SUMMARY_CHARS_MAX`) là **14.690**. Trần chốt lại: base ≤ 6.000 (giữ), đầy đủ ≤ 15.000.
8. **Ngôn ngữ**: prompt gửi model giữ **tiếng Anh**; thay đổi này **không** thêm chuỗi UI ⇒ **không** sửa ba catalogue `en`/`zh_CN`/`zh_TW` (FR-008 thỏa vì không có chuỗi mới).
9. **Cache prompt-prefix**: danh sách tool của một run **cố định** (`toolsForRun`), và bullet mới có điều kiện theo **đúng** danh sách đó ⇒ phần đầu request vẫn ổn định trong một run; không đổi cơ chế dựng prompt.
10. **Docs**: cập nhật `docs/features/agent-and-side-panel.md` mô tả ngắn hướng dẫn tool/skill. **Không** đổi `AGENTS.md` (không có ràng buộc nào đổi) và **không** đổi bất biến.
11. **Không** đụng `src/store/**`, không thêm phụ thuộc, không đổi cấu hình.

## 2. Thay đổi

- `src/agent/prompt.ts` — 4 bullet có điều kiện mới trong `toolGuide`; 1 bullet trong `ROLE`; 1 câu trong `PERMISSIONS`.
- `src/agent/__tests__/request.test.ts` — test bullet theo điều kiện; test hạn mức; khẳng định `CONTRACT`/`## Language` không đổi.
- `docs/features/agent-and-side-panel.md` — mô tả ngắn hướng dẫn tool/skill.

Không đổi: `src/agent/skills.ts` (giữ), `src/agent/compaction.ts`, `src/agent/tools.ts`, `src/browser-control/**`, locale.

## 3. Kiểm thử

- **Unit prompt** (`src/agent/__tests__/request.test.ts`, cùng style `skills.test.ts`):
  - Có `console`/`network`/`resource`/`script` trong `tools` ⇒ bullet tương ứng **xuất hiện**; thiếu tool ⇒ bullet **vắng**.
  - Bullet `script` nêu rõ **luôn hỏi** người dùng, mọi chế độ.
  - Prompt **không** nhắc `point`/`screenshot` khi chúng không có trong `tools` (model không vision).
  - `CONTRACT` xuất hiện **nguyên văn**; có `## Language`; custom-instructions vẫn ở đúng mục.
  - **Hạn mức**: base ≤ 6.000; đầy đủ (Skills tối đa + custom 1.500) ≤ 15.000 ký tự.
- **Giữ test hiện có**: `src/agent/__tests__/skills.test.ts` (mục Skills) không đổi hành vi.
- **Chạy**: `pnpm prettier`, `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.
- **SC-001 (tay, không CI)**: kịch bản "gửi mà trang không phản ứng"; mục tiêu **≥ 4/5** lần agent **đọc console/network** trước khi lặp lại thao tác. Các evaluation cần model thật không nằm trong CI, chạy tay trước khi merge.

## 4. Hạn mức chốt

| Hạng mục | Trần |
|---|---|
| Base (`ROLE`+`CONTRACT`+`PERMISSIONS`+`toolGuide`, mọi tool) | 6.000 ký tự |
| Prompt đầy đủ (kèm Skills tối đa + custom 1.500) | 15.000 ký tự |
| Custom-instructions | 1.500 ký tự (giữ nguyên, `CUSTOM_INSTRUCTIONS_MAX`) |
| Bullet mới trong `toolGuide` | 4 (console, network, resource, script) |
| Tỉ lệ SC-001 (đọc console/network trước khi lặp) | ≥ 4/5 (tay) |

## 5. Rủi ro & xử lý

- **Phình prompt**: rủi ro chính. Xử lý bằng trần đo được ở §4 và test cứng.
- **Nhắc tool vắng**: bullet có điều kiện theo `tools`; test khẳng định `point`/`screenshot` không xuất hiện khi vắng.
- **Đụng cache prompt-prefix**: danh sách tool cố định trong run; bullet là hàm thuần của danh sách đó.
- **Trùng với 005**: US2 đã có; chỉ xác nhận, tránh viết lại gây lệch hành vi.
