# Requirements Quality Checklist: Nhắm mục tiêu bằng selector và point

**Purpose**: "Unit tests for requirements" — kiểm tra chất lượng yêu cầu của spec 008 (không phải kiểm thử code).
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md) · [plan.md](../plan.md)
**Ownership**: Reviewer-owned. `[x]` nghĩa là người duyệt xác nhận tiêu chí chất lượng yêu cầu đã đạt; `[x]` KHÔNG có nghĩa là code đã xong. `/speckit.implement` đọc trạng thái này nhưng không tự đổi dấu.

## Requirement Completeness

- [ ] CHK001 - Are both new target forms (selector and point) specified with their own resolution inputs and accepted cases? [Completeness, Spec §FR-001, §FR-004]
- [ ] CHK002 - Is the "exactly one node" rule stated for selector, with the outcomes for the 0 and >1 cases? [Completeness, Spec §FR-002, §US1]
- [ ] CHK003 - Is the point coordinate basis (the tab's latest screenshot, with origin and scale) documented as the mốc? [Completeness, Spec §FR-008, Clarification 2026-12-17]
- [ ] CHK004 - Is the element-under-point classification requirement stated for the pointer case? [Completeness, Spec §FR-005]
- [ ] CHK005 - Is the receipt required to name the target mechanism for every action? [Completeness, Spec §FR-006, §US3]

## Requirement Clarity

- [ ] CHK006 - Is selector resolution scoped unambiguously (the target frame's document only, no shadow root)? [Clarity, Spec §FR-001, Clarification 2026-12-17]
- [ ] CHK007 - Is "re-checked before dispatch" quantified for selector (same single node and same identity)? [Clarity, Spec §FR-003]
- [ ] CHK008 - Is "the tab's latest screenshot" defined so a stale image is rejected rather than guessed? [Clarity, Spec §FR-008, §Edge Cases]
- [ ] CHK009 - Is the DPR/Retina requirement tied to a concrete quantity (the image's scale) rather than a vague "convert correctly"? [Clarity, Spec §FR-008, §SC-004]
- [ ] CHK010 - Is the set of capabilities that gate selector and point named explicitly? [Clarity, Spec §FR-004, §FR-007, §Assumptions]

## Requirement Consistency

- [ ] CHK011 - Do the "exactly one node" rule and the fail-closed rule agree between §FR-002 and §FR-009? [Consistency, Spec §FR-002, §FR-009]
- [ ] CHK012 - Do the availability rules agree across §FR-004, §FR-007 and the Assumptions? [Consistency, Spec §FR-004, §FR-007, §Assumptions]
- [ ] CHK013 - Does the point-classification rule align with the existing submit/pay/delete confirmation rule? [Consistency, Spec §FR-005, §US2]
- [ ] CHK014 - Is the "no new Chrome permission" requirement consistent with the capability approach? [Consistency, Spec §FR-010, §FR-007]

## Acceptance Criteria Quality

- [ ] CHK015 - Can "selector matches uniquely ⇒ correct node" be objectively verified (a scenario with id-only target)? [Measurability, Spec §SC-001]
- [ ] CHK016 - Is "point never offered to a non-vision model" checkable from the tool list? [Measurability, Spec §SC-002]
- [ ] CHK017 - Is "100% of receipts name the mechanism" tied to a checkable receipt field? [Measurability, Spec §SC-003, §FR-006]
- [ ] CHK018 - Is the Retina case tied to a stated device scale factor? [Measurability, Spec §SC-004]
- [ ] CHK019 - Are the build/quality gates listed as pass conditions? [Measurability, Spec §SC-005]

## Scenario Coverage

- [ ] CHK020 - Are the primary and both rejection flows (0, >1) covered by acceptance scenarios for selector? [Coverage, Spec §US1]
- [ ] CHK021 - Is the canvas/no-DOM point case covered by an acceptance scenario? [Coverage, Spec §US2, §Edge Cases]
- [ ] CHK022 - Is the "receipt distinguishes the mechanism" flow covered for both selector and point? [Coverage, Spec §US3]
- [ ] CHK023 - Are the pointer tools beyond `click` (set/type/press/…) considered for the new target forms? [Coverage, Spec §FR-001, Plan §1.1]

## Edge Case Coverage

- [ ] CHK024 - Is a selector inside a shadow root (open or closed) specified to be unreachable with a typed error? [Edge Case, Spec §Edge Cases, §FR-001]
- [ ] CHK025 - Is a point when no screenshot exists for the tab specified to be rejected? [Edge Case, Spec §Edge Cases, §FR-008]
- [ ] CHK026 - Is a point over a region with no DOM element specified to still dispatch and be reported? [Edge Case, Spec §Edge Cases]
- [ ] CHK027 - Is a out-of-viewport point specified not to auto-scroll? [Edge Case, Spec §Edge Cases]
- [ ] CHK028 - Is a selector that matches a non-interactable node specified to fail like a ref (actionability)? [Edge Case, Spec §Edge Cases]

## Non-Functional Requirements

- [ ] CHK029 - Is the "elements are never found through Puppeteer" constraint preserved while allowing selector? [Non-Functional, Spec §FR-001, §FR-011]
- [ ] CHK030 - Is bounding (budget/one-send/no-retry) stated for selector and point? [Non-Functional, Spec §FR-003, §FR-009]

## Dependencies & Assumptions

- [ ] CHK031 - Is the dependency on 004/007 and technical independence recorded? [Dependency, Spec §Phụ thuộc]
- [ ] CHK032 - Are the assumptions (point inherits action classification; ref stays default) validated as in-scope? [Assumption, Spec §Assumptions]

## Ambiguities & Conflicts

- [ ] CHK033 - Does any requirement still carry an unresolved placeholder or a vague adjective without a metric? [Ambiguity]
- [ ] CHK034 - Does the `AGENTS.md` change (§FR-011) avoid contradicting the "no Puppeteer" constraint? [Conflict, Spec §FR-011]
