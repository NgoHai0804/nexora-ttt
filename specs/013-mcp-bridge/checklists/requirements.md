# Specification Quality Checklist: Cầu nối MCP cho lớp điều khiển trình duyệt

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-18
**Feature**: [spec.md](../spec.md)

**Note**: Reviewer-owned. Mark `[x]` only when the reviewer confirms the criterion is satisfied.

## Content Quality

- [ ] No implementation details (languages, frameworks, APIs) — phán đoán của người review: spec ghi lại các quyết định kiến trúc người dùng đã chốt (bridge stdio + WebSocket localhost, `ws`, `npx`) và tham chiếu tệp hiện có trong mục Bối cảnh/Phụ thuộc.
- [ ] Focused on user value and business needs
- [ ] Written for non-technical stakeholders
- [x] All mandatory sections completed (User Scenarios, Requirements, Success Criteria) — có đủ ở `spec.md`.

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain — đã làm rõ 3 điểm ở `## Clarifications` (FR-016 khôi phục tab, FR-026 chỉ báo viền sáng, FR-043 vị trí `mcp-bridge/` + bước maintainer).
- [ ] Requirements are testable and unambiguous — phán đoán của người review sau khi clarify.
- [x] Success criteria are measurable — SC-001..SC-011 có ngưỡng/đếm cụ thể.
- [ ] Success criteria are technology-agnostic (no implementation details) — phán đoán của người review; SC-008/SC-009/SC-010 nhắc công cụ kiểm thử của repo.
- [x] All acceptance scenarios are defined — US1–US5 đều có Acceptance Scenarios.
- [x] Edge cases are identified — mục Edge Cases.
- [x] Scope is clearly bounded — FR-001 (chỉ lớp, không agent), FR-019 (capability), FR-045 (không đổi hành vi hiện có), Assumptions.
- [x] Dependencies and assumptions identified — mục Phụ thuộc và Assumptions.

## Feature Readiness

- [ ] All functional requirements have clear acceptance criteria — phán đoán của người review.
- [x] User scenarios cover primary flows — kết nối/đọc trang, chia sẻ tab, quyền ghi/thẻ duyệt, vòng đời/một client/khôi phục, cấu hình/tài liệu.
- [ ] Feature meets measurable outcomes defined in Success Criteria — phán đoán của người review (chưa triển khai).
- [ ] No implementation details leak into specification — phán đoán của người review.

## Feature-specific

- [x] Phạm vi chỉ mở lớp điều khiển trình duyệt, không mở agent/model; chỉ khai báo capability `tools` — FR-001.
- [x] Một kết nối MCP tại một thời điểm; bridge thứ hai bị từ chối — FR-012, SC-005.
- [x] Xác thực token do extension sinh + Origin + token ở message đầu tiên (không trên URL) — FR-007, FR-008, SC-004.
- [x] Tab chỉ vào phiên khi người dùng chủ động chia sẻ hoặc do MCP tự mở — FR-014, FR-015, FR-017.
- [x] Quyền ghi theo Ask/Auto + site rule; thẻ duyệt trong side panel + badge; thanh toán/cấp quyền/prompt dialog luôn là bước người dùng — FR-027..FR-032, SC-003.
- [x] Capability cố định: core + selector + vision + eval + files (bytes/base64, không đường dẫn đĩa), không `human`, `devtools` tắt — FR-019, FR-020.
- [x] Tên tool giữ nguyên layer; schema/mô tả sinh từ catalogue — FR-006, SC-002.
- [x] Hủy lời gọi, modal đang chờ, vòng đời service worker, trạng thái disposable — FR-023, FR-024, FR-038..FR-041, SC-006.
- [x] Không thêm quyền Chrome/cảnh báo cài đặt; bốn catalogue ngôn ngữ; tài liệu cập nhật — FR-036, FR-042, SC-009, SC-010.
- [x] Các điểm còn mở (FR-016, FR-026, FR-043) đã được chốt trong Clarifications — 3 câu hỏi đã trả lời, 0 marker còn lại.

## Evidence (agent, Phase 1)

- `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `contracts/mcp-wire.md`, `contracts/mcp-tools.md`, `quickstart.md`, `status.json` đều tồn tại trong `specs/013-mcp-bridge/`.
- `Select-String -Pattern '\[NEEDS CLARIFICATION' specs/013-mcp-bridge/spec.md` không trả kết quả; `unresolved_clarifications: 0`.
- `powershell -NoProfile -File .../gate-check.ps1 -FeatureDir specs/013-mcp-bridge` → `GATE: READY`.
- `pnpm exec prettier --check "specs/013-mcp-bridge/**/*.md"` → `All matched files use Prettier code style!`.
- `/speckit.analyze` (phiên 2026-12-18): 0 critical, 0 high, 0 medium sau khi sửa FR-002 (ping exception), FR-012 (một phiên), FR-018/FR-026 (gộp chỉ báo), thứ tự tạo phiên layer, và bổ sung dẫn chiếu FR-009/FR-021/FR-030/SC-002 vào tasks.
- Review lại (2026-12-18, sau phản hồi "review lại"): phát hiện spec MCP đã cũ so với bản hiện hành `2026-07-28` (stateless, `server/discover`, `_meta`, `resultType`, `ttlMs`/`cacheScope`, bỏ `initialize`/`ping`) và một số lệch nhỏ (US4 "bridge thứ hai", upload schema không giới hạn base64, FR-038 hàng đợi, token tạo khi bật/Copy). Đã cập nhật spec/plan/research/data-model/contracts/tasks/quickstart để hỗ trợ `2026-07-28` + legacy `2025-11-25`/`2025-06-18`, tạo phiên layer sau `auth_ok`; gate vẫn `READY`, prettier đạt, mọi FR/SC/field ràng buộc được tasks dẫn chiếu.
- `tasks.md` có 67 task T001–T067, không trùng; mọi FR/SC của spec được dẫn chiếu ít nhất một lần.
- Các mục còn `[ ]` là phán đoán chất lượng yêu cầu/sign-off của người review; agent không tick thay và không đặt `approved_by`.

## Sign-off (human)

- [ ] Reviewer has read spec.md, plan.md and tasks.md
- [ ] Reviewer approves the spec for implementation

**Signed by**: _(chưa)_ · **Date**: _(chưa)_

## Notes

- The Sign-off block is **human-only**; an agent never signs it.
- Feature này **thêm kênh ngoài duy nhất được phép** (cầu nối MCP) nên phải kiểm lại các bất biến của lớp và câu "chưa có MCP" trong `AGENTS.md`; `AGENTS.md` là tệp chỉ maintainer sửa (file-guard) ⇒ ghi issue/ghi chú cho maintainer.
- `mcp-bridge/package.json` và `pnpm-workspace.yaml` bị file-guard chặn với PR thường; đã chốt ở FR-043: mã nguồn/test ở `mcp-bridge/`, manifest/workspace là bước riêng của maintainer.
- Các mục để `[ ]` là phán đoán chất lượng yêu cầu (testable/unambiguous, đủ tiêu chí nghiệm thu, đạt measurable outcomes) — người review quyết.
