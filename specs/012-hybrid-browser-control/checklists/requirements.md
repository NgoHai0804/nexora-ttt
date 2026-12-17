# Specification Quality Checklist: Điều khiển web có DOM và vùng đồ họa (hybrid browser control)

**Purpose**: Validate specification completeness and quality before proceeding to implementation
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

**Note**: Reviewer-owned. Mark `[x]` only when the reviewer confirms the criterion is satisfied.

## Content Quality

- [x] No implementation details (languages, frameworks, APIs) — phần FR-01..FR-03/FR-05 bằng tiếng Việt nghiệp vụ; phần bằng chứng tệp nằm trong mục "Cơ sở trong repo" như các spec 008/009/011.
- [x] Focused on user value and business needs
- [x] All mandatory sections completed (User Scenarios, Requirements, Success Criteria)

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain (đã làm rõ 5 điểm, xem `## Clarifications`)
- [ ] Requirements are testable and unambiguous
- [x] Success criteria are measurable (SC-001..SC-010)
- [x] All acceptance scenarios are defined (US1–US4)
- [x] Edge cases are identified
- [x] Scope is clearly bounded (mục Assumptions + FR-07/FR-08 cho cơ chế seed)
- [x] Dependencies and assumptions identified

## Feature Readiness

- [ ] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows (Sheets, Colab, canvas lai, web vẽ toàn bộ)
- [ ] Feature meets measurable outcomes defined in Success Criteria
- [x] Scope của lớp điều khiển trình duyệt được nêu rõ là không đổi bất biến

## Feature-specific

- [x] Cơ chế chọn theo đích (DOM vs hình ảnh) được nêu rõ: FR-01/FR-02, nhấn mạnh tận dụng cơ chế point đã có
- [x] Ảnh cũ / bước stale và hit-test trên canvas được nêu rõ (FR-02, Edge Cases)
- [x] Khôi phục chỉ đọc console/network khi liên quan; bàn giao khi mơ hồ (FR-03, SC-007)
- [x] Bốn skill theo ứng dụng nêu rõ nội dung bắt buộc (dấu hiệu editor, định vị, xác nhận focus, bằng chứng hoàn tất, tình huống dừng), mỗi skill **nhỏ, một việc**, **≤ trần `BODY_CUT`** — FR-04, SC-009
- [x] Luật **chống lặp** có hạn mức (không lặp call y hệt; quan sát lại; báo chưa xác minh/bàn giao) ở prompt + tình huống dừng mỗi skill — FR-09, SC-011
- [x] Cơ chế seed (`builtin`, gieo một lần, bật sẵn, không ghi đè) + nhãn 4 catalogue — FR-07/FR-08, SC-009
- [x] Phép đo trước/sau là mã trong bộ eval thật; ngưỡng không-hồi-quy + ngân sách ảnh cứng — FR-05/FR-06, SC-003..SC-006
- [x] Ranh giới không đổi: không thêm tool/entry point, không đổi `chrome.debugger`/Puppeteer/refs, script luôn hỏi — SC-008

## Sign-off (human)

- [ ] Reviewer has read spec.md, plan.md and tasks.md
- [ ] Reviewer approves the spec for implementation

**Signed by**: _(chưa)_ · **Date**: _(chưa)_

## Notes

- The Sign-off block is **human-only**; an agent never signs it.
- Spec này **chạm `src/store/**`** (nguồn `builtin` + seed) và `src/agent/prompt.ts`; các bất biến `AGENTS.md` của lớp điều khiển trình duyệt phải được kiểm lại ở bước review.
- `AGENTS.md` là file chỉ maintainer sửa (file-guard); nếu mô tả skill mặc định cần vào `AGENTS.md`, mở issue cho maintainer.
- Các mục để `[ ]` là phán đoán chất lượng yêu cầu (testable/unambiguous, FR đủ tiêu chí nghiệm thu, đạt measurable outcomes) — người review quyết.
