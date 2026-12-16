# Feature Specification: Hệ thống skill (model tự nạp)

**Feature Branch**: `005-skills-system`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Yêu cầu người dùng: "Quản lý skill" và "các skill đặc biệt như gg sheet, vân vân nhưng web đặc thù". Spec này là **cơ chế** skill; việc agent tự sinh skill nằm ở `specs/006-agent-authored-skills`, và nội dung skill site chỉ là văn xuôi trong giai đoạn đầu.

**Phụ thuộc**: nên làm sau `specs/004-console-network-resource` (không bắt buộc), trước `specs/006-agent-authored-skills`.

## Bối cảnh

Hiện chỉ có hai thứ gần với "tri thức cho model": **custom instructions** (một chuỗi 1.500 ký tự, chỉ của người dùng) và **shortcuts** — đã dùng đúng định dạng Agent Skills `SKILL.md` (`src/store/shortcuts.ts`) nhưng bị đánh dấu `disable-model-invocation: true`, tức **chỉ người dùng gọi bằng `/`**, model không tự nạp. Repo ghi rõ "skills mà model tự nạp" là **hoãn khỏi bản đầu** (`docs/out-of-scope.md`, `AGENTS.md`). Spec này mở lại hạng mục đó: cho model **tự nạp hướng dẫn theo tình huống**, có phạm vi theo site, mà **không** cho skill đổi danh sách tool (để giữ cache prompt).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Người dùng tạo skill, model tự nạp khi phù hợp (Priority: P1)

Người dùng mở Settings → Skills, tạo một skill tên "Điền đơn thuế" với mô tả rõ ràng và phần thân hướng dẫn. Khi người dùng giao một việc khớp mô tả, agent nhận ra skill phù hợp, **nạp phần thân** rồi làm theo hướng dẫn — mà không cần người dùng gõ `/`.

**Why this priority**: Đây là điều cốt lõi người dùng yêu cầu và là nền cho site skill. Không có nó thì các phần sau vô nghĩa.

**Independent Test**: Tạo một skill model-nạp có mô tả phân biệt; giao một việc khớp; xác nhận agent nạp đúng thân skill và dùng nó, còn công việc không khớp thì skill không vào context.

**Acceptance Scenarios**:

1. **Given** có skill model-nạp đang bật, **When** người dùng giao việc khớp mô tả, **Then** agent nạp thân skill và áp dụng.
2. **Given** có nhiều skill, **When** bắt đầu một run, **Then** chỉ **tên + mô tả** của skill model-nạp nằm trong prompt, phần thân KHÔNG (nạp theo yêu cầu).
3. **Given** một skill đang tắt, **When** giao việc khớp mô tả, **Then** skill đó không được nạp.

---

### User Story 2 - Skill theo site được ưu tiên khi tab khớp (Priority: P1)

Người dùng lưu một skill có `site-scope: docs.google.com`. Khi tab đang hoạt động thuộc site đó, agent thấy skill này nổi bật trong hướng dẫn và nạp khi cần; ở site khác nó không được nêu.

**Why this priority**: Đây chính là "skill đặc thù web" (Google Sheets...). Xếp ngang P1 vì nó là lý do chính người dùng muốn skill.

**Independent Test**: Tạo hai skill cùng mô tả, một có site-scope khớp tab hiện tại, một không; xác nhận chỉ skill khớp site được nêu và nạp.

**Acceptance Scenarios**:

1. **Given** tab thuộc site của một skill, **When** agent bắt đầu xử lý, **Then** skill đó được nêu là phù hợp với site hiện tại.
2. **Given** tab không thuộc site của skill, **When** xử lý, **Then** skill đó không được nêu.
3. **Given** skill có phạm vi nhiều hostname, **When** tab khớp một hostname con phù hợp, **Then** skill được coi là phù hợp theo quy tắc chốt ở plan.

---

### User Story 3 - Giữ tương thích với shortcuts hiện có (Priority: P2)

Các shortcut người dùng đã lưu (định dạng `SKILL.md`, người-dùng-gọi) vẫn hoạt động nguyên vẹn qua `/`; hệ thống skill mới dùng **cùng định dạng**, chỉ thêm khả năng "model nạp".

**Why this priority**: Tránh hai định dạng song song và tránh phá dữ liệu người dùng đang có.

**Independent Test**: Mở `/` thấy shortcut cũ; một skill mới có thể vừa người-dùng-gọi vừa model-nạp.

**Acceptance Scenarios**:

1. **Given** có shortcut cũ, **When** người dùng gõ `/`, **Then** nó vẫn hiện và chạy như trước.
2. **Given** một skill đặt cả hai cờ, **When** người dùng gõ `/`, **Then** nó chạy như shortcut; **When** agent xử lý việc khớp, **Then** nó cũng có thể được model nạp.

---

### Edge Cases

- Rất nhiều skill: tổng phần luôn-hiện (tên + mô tả) bị chặn theo hạn mức; khi vượt, nêu rõ phần bị lược.
- Mô tả quá dài: cắt theo hạn mức và nêu rõ.
- Thân skill quá lớn: nạp theo yêu cầu nhưng cắt theo hạn mức và nêu rõ.
- Trùng tên skill: không tự ghi đè; nêu xung đột.
- Frontmatter thiếu/không hợp lệ: skill bị coi là không hợp lệ, hiện lỗi trong UI, không nạp.
- Skill tham chiếu một tool không có trong run: skill vẫn nạp dạng văn bản; agent tự thấy tool đó không tồn tại.
- Skill bị xoá giữa run: nạp sau đó thất bại có kiểu, không lỗi thầm.
- Ngôn ngữ: chuỗi UI mới có ở cả ba catalogue (`en`, `zh_CN`, `zh_TW`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống MUST lưu skill trong IndexedDB (store mới) và MUST dùng định dạng `SKILL.md` mở rộng (frontmatter có `name`, `description`, cờ người-dùng-gọi, cờ model-nạp, `site-scope`).
- **FR-002**: Hệ thống MUST có hai cách gọi skill: **người-dùng-gọi** (như shortcuts hiện có, qua `/`) và **model-nạp** (mới).
- **FR-003**: Ở đầu mỗi run, phần **luôn-hiện** chỉ gồm tên + mô tả (và `site-scope`) của skill model-nạp đang bật, trong hạn mức số lượng và số ký tự; phần thân MUST NOT nằm trong prompt ở giai đoạn này.
- **FR-004**: Hệ thống MUST có một tool cho agent để **liệt kê** skill phù hợp và **nạp** thân một skill theo yêu cầu; thân chỉ vào context khi agent nạp.
- **FR-005**: Việc nạp skill MUST NOT thay đổi danh sách tool của run (giữ cache prompt-prefix; xem `src/agent/tools.ts`).
- **FR-006**: Khi tab đang hoạt động khớp `site-scope` của một skill, skill đó MUST được nêu là phù hợp với site hiện tại; khi không khớp, MUST NOT được nêu.
- **FR-007**: Settings MUST có mục **Skills** để liệt kê/tạo/sửa/bật-tắt/xoá skill; mục này MUST hiển thị nguồn (người dùng hay agent — xem spec 006).
- **FR-008**: Hệ thống MUST dùng lại bộ phân tích và định dạng `SKILL.md` hiện có, giữ shortcut cũ chạy nguyên vẹn.
- **FR-009**: Skill MUST NOT đổi danh sách tool, MUST NOT đổi chế độ quyền, và MUST NOT tự chạy script hay hành động hệ trọng; skill chỉ là **hướng dẫn văn bản**.
- **FR-010**: Thân skill khi vào context MUST được đánh dấu rõ là **hướng dẫn** (ngang mức custom instructions), tách biệt với nội dung trang (dữ liệu).
- **FR-011**: Mọi phần bị cắt (danh sách, mô tả, thân) MUST nêu rõ đã bị cắt (degrade loudly).
- **FR-012**: Mọi chuỗi UI mới MUST có ở cả ba catalogue ngôn ngữ.
- **FR-013**: Trong giai đoạn này, skill site MUST chỉ là **văn xuôi**; MUST NOT mang selector hay script (điều đó thuộc spec 008/007 nếu sau này mở).

### Key Entities

- **Skill**: một mục tri thức — `name`, `description`, `body`, cờ người-dùng-gọi, cờ model-nạp, `site-scope`, `enabled`, `source`, thời điểm cập nhật.
- **SkillScope (site-scope)**: tập hostname skill áp dụng; rỗng nghĩa là mọi site.
- **SkillSummary**: phần luôn-hiện (tên + mô tả + scope) nằm trong prompt.
- **SkillBody**: phần thân, chỉ nạp theo yêu cầu.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chi phí context của hệ skill ở đầu run là **hữu hạn và độc lập** với số skill (nhờ chỉ hiện tóm tắt trong hạn mức), đo được trên số ký tự prompt.
- **SC-002**: Trong một bộ kịch bản, agent nạp đúng skill khi việc khớp mô tả và KHÔNG nạp khi không khớp (tỉ lệ đạt mục tiêu chốt ở plan).
- **SC-003**: Shortcut cũ vẫn hoạt động 100% qua `/`; không có di trú dữ liệu phá vỡ shortcut hiện có.
- **SC-004**: Danh sách tool của một run không đổi trước/sau khi nạp skill (bất biến cache prompt giữ nguyên).
- **SC-005**: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; test catalogue ba ngôn ngữ đạt.

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

- **Store**: `src/store/types.ts` (kiểu `Skill`), store mới `src/store/skills.ts`; mở rộng `src/store/shortcuts.ts` (dùng chung `SKILL.md`).
- **Agent**: `src/agent/prompt.ts` (mục **Skills** khi có skill model-nạp), `src/agent/tools.ts` (thêm tool `skills` với hành động liệt kê/nạp; giữ danh sách tool cố định).
- **UI**: `src/options/App.tsx` (mục nav **Skills**), `src/options/SkillsSection.tsx` (mới); `src/ui/shortcuts.tsx` (dùng chung định dạng).
- **Chuỗi**: `src/ui/locales/{en,zh_CN,zh_TW}.json`.
- **Docs**: trang `docs/features/skills.md` (mới), `docs/out-of-scope.md` (bỏ dòng "skills mà model tự nạp"), `AGENTS.md`.

## Đề xuất cập nhật `AGENTS.md`

- **Scope**: bỏ "skills the model loads" khỏi danh sách **không thuộc bản đầu**; nêu hệ skill mới là một phần sản phẩm.
- **Structure**: thêm store skill vào `src/store/` và trang Skills vào `src/options/`.
- **Ràng buộc cố định**: ghi rõ một ràng buộc mới — **skill không được đổi danh sách tool của run** (giữ cache prompt).
- Cập nhật `docs/out-of-scope.md` để bỏ mục skill-model-nạp.

## Assumptions

- Định dạng dùng lại `SKILL.md` để tương thích shortcuts; chỉ thêm cờ `model-invocable` và `site-scope`.
- Phần luôn-hiện bị chặn theo hạn mức cố định; giá trị chốt khi lập plan.
- Skill là hướng dẫn văn bản; không mang code ở giai đoạn này.
- Quy tắc khớp `site-scope` (chính xác hostname, hostname con, hay theo `siteOf` của lớp) chốt khi lập plan; mặc định dùng cách `siteOf` hiện có.
- Ngôn ngữ spec: tiếng Việt.
