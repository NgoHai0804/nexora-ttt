# Feature Specification: Cập nhật hướng dẫn tool và system prompt cho agent

**Feature Branch**: `009-agent-tool-guidance`

**Created**: 2026-12-16

**Status**: Draft

**Input**: Yêu cầu người dùng: "cải thiện tool, skill, system prompt để agent thao tác dễ hơn ở trình duyệt". Đây là spec tổng hợp phần **prompt/hướng dẫn** cho các tool và skill được thêm ở 004–008.

**Phụ thuộc**: chạy **sau cùng**, sau khi 004–008 đã chốt, vì nó mô tả chúng trong prompt.

## Bối cảnh

System prompt của agent hiện là các template string inline trong `src/agent/prompt.ts` (`ROLE`, `CONTRACT`, `PERMISSIONS`, `toolGuide`) và `src/agent/compaction.ts` (`SUMMARY_SYSTEM`); không có nạp file. `toolGuide` liệt kê tên tool và một vài bullet có điều kiện. Khi thêm tool mới (`console`, `network`, `resource`, `script`, `skills`) và khái niệm skill, phần hướng dẫn cần được cập nhật để agent biết **khi nào** dùng chúng — nếu không, tool sẽ nằm đó mà ít được dùng hoặc dùng sai. Spec này giữ prompt **có hạn mức** và **không phình to**.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Agent biết dùng tool mới (Priority: P1)

Agent mới có `console`, `network`, `resource`, `script`, `skills`. Hướng dẫn nói rõ khi nào nên đọc console/network (khi thao tác không có hiệu quả mong đợi), khi nào cân nhắc script (khi tool DOM không đủ), và script luôn cần xác nhận.

**Why this priority**: Tool mới mà không có hướng dẫn thì gần như vô dụng.

**Independent Test**: Chạy một kịch bản mà thao tác "gửi nhưng không phản ứng"; xác nhận agent tự dùng `network`/`console` để chẩn đoán thay vì lặp lại cú click.

**Acceptance Scenarios**:

1. **Given** thao tác không có hiệu quả, **When** agent cân nhắc bước kế tiếp, **Then** hướng dẫn khiến nó nghĩ tới đọc console/network.
2. **Given** cần làm gì đó tool DOM không đủ, **When** agent cân nhắc, **Then** hướng dẫn khiến nó nghĩ tới script và biết script luôn cần xác nhận.

---

### User Story 2 - Mục Skills chỉ hiện khi có skill (Priority: P1)

Khi có skill model-nạp, prompt có mục **Skills** (tóm tắt + cách nạp theo yêu cầu). Khi không có skill nào, mục này vắng mặt để không tốn context.

**Why this priority**: Giữ prompt gọn và đúng ngữ cảnh; liên quan trực tiếp spec 005.

**Independent Test**: Không có skill thì prompt không có mục Skills; thêm một skill thì mục xuất hiện, có giới hạn.

**Acceptance Scenarios**:

1. **Given** không có skill model-nạp, **When** dựng prompt, **Then** không có mục Skills.
2. **Given** có skill model-nạp, **When** dựng prompt, **Then** mục Skills hiện với tóm tắt trong hạn mức và hướng dẫn nạp theo yêu cầu.

---

### User Story 3 - Prompt có hạn mức (Priority: P2)

Tổng độ dài prompt vẫn trong hạn mức đã định; các mục mới bị cắt có kiểm soát khi cần; không lặp lại mô tả tool vốn đã có trong schema.

**Why this priority**: Tránh phình context làm loãng hướng dẫn; xếp P2.

**Independent Test**: Đo độ dài prompt trước/sau; xác nhận nằm trong hạn mức và các phần bị cắt có nêu rõ.

**Acceptance Scenarios**:

1. **Given** nhiều tool và skill, **When** dựng prompt, **Then** tổng độ dài trong hạn mức chốt ở plan.
2. **Given** phần bị cắt, **When** xem prompt/kết quả, **Then** có nêu rõ đã lược.

---

### Edge Cases

- Skill tóm tắt vượt hạn mức: cắt và nêu rõ.
- Tool bị ẩn theo khả năng (point khi không vision, `screenshot` khi không vision): hướng dẫn không nhắc tool không có.
- `custom-instructions` của người dùng (1.500 ký tự) vẫn giữ nguyên chỗ đứng, không bị mục mới lấn át.
- Đổi prompt không được phá cache prompt-prefix một cách bất ngờ (danh sách tool vẫn cố định trong một run).
- Ngôn ngữ trả lời: quy tắc `## Language` giữ nguyên.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `toolGuide` MUST cập nhật để bao gồm các tool mới (`console`, `network`, `resource`, `script`, `skills`) cùng hướng dẫn **khi nào** dùng, dưới dạng có điều kiện (chỉ nhắc tool đang có mặt trong run).
- **FR-002**: Prompt MUST có mục **Skills** chỉ khi tồn tại skill model-nạp đang bật; MUST vắng mặt khi không có.
- **FR-003**: Hướng dẫn MUST nói rõ script luôn cần người dùng xác nhận ở mọi chế độ, để agent không kỳ vọng nó chạy tự động.
- **FR-004**: Hướng dẫn MUST nói rõ console/network là để chẩn đoán khi thao tác không có hiệu quả mong đợi (tách "đã gửi" khỏi "trang phản ứng").
- **FR-005**: Tổng độ dài prompt MUST nằm trong hạn mức chốt ở plan; khi cắt, MUST nêu rõ.
- **FR-006**: Prompt MUST NOT mô tả tool không có trong run (ví dụ point khi model không vision).
- **FR-007**: Việc cập nhật prompt MUST NOT thay đổi `CONTRACT` (nội dung trang là dữ liệu) hay `## Language` và MUST NOT lấn `custom-instructions` của người dùng.
- **FR-008**: Mọi chuỗi UI mới (nếu có) MUST có ở cả ba catalogue ngôn ngữ; prompt gửi model giữ tiếng Anh như hiện có.

### Key Entities

- **Tool Guide**: phần `## Tools` trong prompt; liệt kê và hướng dẫn dùng tool có điều kiện.
- **Skills Section**: mục prompt tóm tắt skill model-nạp và cách nạp theo yêu cầu.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Trong một bộ kịch bản, agent dùng console/network để chẩn đoán trong tình huống thao tác không hiệu quả, với tỉ lệ đạt chốt ở plan.
- **SC-002**: Prompt không có mục Skills khi không có skill, và có khi có skill, trong 100% trường hợp kiểm thử.
- **SC-003**: Độ dài prompt nằm trong hạn mức chốt ở plan ở mọi cấu hình tool/skill thử nghiệm.
- **SC-004**: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` đều đạt; test prompt hiện có (`src/agent/__tests__/request.test.ts`) vẫn đạt và được bổ sung cho mục Skills.

## Phạm vi kỹ thuật bị ảnh hưởng *(định hướng, chốt khi lập plan)*

- **Agent**: `src/agent/prompt.ts` (`toolGuide`, thêm mục Skills, `ROLE` cho script/network), `src/agent/compaction.ts` (`SUMMARY_SYSTEM` nếu cần nhắc tool mới).
- **Test**: `src/agent/__tests__/request.test.ts` và test prompt liên quan.
- **Docs**: `docs/features/agent-and-side-panel.md`.
- **`AGENTS.md`**: không đổi bất biến; chỉ có thể nhắc trong mô tả prompt nếu cần.

## Đề xuất cập nhật `AGENTS.md`

Không đổi ràng buộc cố định. Chỉ cập nhật tài liệu `docs/features/agent-and-side-panel.md` để mô tả hướng dẫn tool/skill mới nếu trang này có nói tới.

## Assumptions

- Hướng dẫn giữ dạng **có điều kiện** như `toolGuide` hiện có, để không nhắc tool vắng mặt.
- Prompt gửi model giữ tiếng Anh; chỉ chuỗi UI cho người dùng cần ba catalogue.
- Hạn mức độ dài prompt chốt khi lập plan, dựa trên các test prompt hiện có.
- Ngôn ngữ spec: tiếng Việt.
