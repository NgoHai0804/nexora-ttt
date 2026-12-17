# Requirements Quality Checklist: Hướng dẫn tool và system prompt

**Purpose**: "Unit tests for requirements" — kiểm tra chất lượng **yêu cầu** của spec 009 (không phải kiểm thử code).
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md) · [plan.md](../plan.md)
**Ownership**: Reviewer-owned. `[x]` nghĩa là người duyệt xác nhận tiêu chí chất lượng yêu cầu đã đạt; `[x]` KHÔNG có nghĩa là code đã xong. `/speckit.implement` đọc trạng thái này nhưng không tự đổi dấu.

## Requirement Completeness

- [ ] CHK001 - Are the four new tools' guidance items (`console`, `network`, `resource`, `script`) each required to appear only when present in the run? [Completeness, Spec §FR-001]
- [ ] CHK002 - Is the guidance for "when to use" each tool specified, not just the tool's existence? [Completeness, Spec §FR-001, §US1]
- [ ] CHK003 - Are the Skills-section contents (summary + how to load on demand) fully enumerated? [Completeness, Spec §FR-002, §Key Entities]
- [ ] CHK004 - Is the conditional presence of the Skills section (present only with an enabled model skill) stated as a requirement? [Completeness, Spec §FR-002, §US2]

## Requirement Clarity

- [ ] CHK005 - Is "script always needs confirmation" quantified as "every run, every mode, no always-allow"? [Clarity, Spec §FR-003]
- [ ] CHK006 - Is the diagnostic use of console/network tied to a concrete trigger ("an action was sent but the page did not react")? [Clarity, Spec §FR-004]
- [ ] CHK007 - Is the prompt length limit resolved to explicit numbers and where they are fixed? [Clarity, Spec §FR-005, §Assumptions; plan §4]
- [ ] CHK008 - Is "must not describe a tool absent from the run" tied to the run's tool list rather than a manual list? [Clarity, Spec §FR-006]

## Requirement Consistency

- [ ] CHK009 - Do the "new guidance" requirements agree with §FR-007's promise not to change `CONTRACT`, `## Language` or the user's custom instructions? [Consistency, Spec §FR-006, §FR-007]
- [ ] CHK010 - Are the conditional-guidance rule (§FR-001/§FR-006) and the fixed-run tool list (§Edge Cases) consistent (prefix stays cached)? [Consistency, Spec §Edge Cases]
- [ ] CHK011 - Do the tool names in the requirements match those actually offered by the agent's tool list (no `point`/`screenshot` unless present)? [Consistency, Spec §FR-006, §Edge Cases]

## Acceptance Criteria Quality

- [ ] CHK012 - Can "agent turns to console/network on a no-effect action" be objectively measured with a stated rate? [Measurability, Spec §SC-001; plan §4]
- [ ] CHK013 - Is the Skills-section presence/absence measured over an explicit check set (100% of cases)? [Measurability, Spec §SC-002]
- [ ] CHK014 - Is the length limit stated as a checkable numeric threshold? [Measurability, Spec §SC-003; plan §4]
- [ ] CHK015 - Are the build/quality gates listed as pass conditions, and the prompt test named? [Measurability, Spec §SC-004]

## Scenario Coverage

- [ ] CHK016 - Is the no-effect-then-diagnose path covered by an acceptance scenario? [Coverage, Spec §US1]
- [ ] CHK017 - Is the "DOM tools not enough → consider script" path covered? [Coverage, Spec §US1]
- [ ] CHK018 - Is the Skills section covered for both the empty and non-empty cases? [Coverage, Spec §US2]

## Edge Case Coverage

- [ ] CHK019 - Is truncation of the Skills summary specified to be stated, never silent? [Edge Case, Spec §Edge Cases, §FR-005]
- [ ] CHK020 - Is a tool hidden by capability (point/vision, `screenshot`) specified to be absent from the guidance? [Edge Case, Spec §Edge Cases, §FR-006]
- [ ] CHK021 - Is the user's custom instructions' standing (1.500 chars) specified to be preserved against new sections? [Edge Case, Spec §Edge Cases, §FR-007]
- [ ] CHK022 - Is the prompt-prefix cache constraint (tool list fixed within a run) addressed? [Edge Case, Spec §Edge Cases]

## Non-Functional Requirements

- [ ] CHK023 - Is the prompt kept within a bounded size a first-class requirement, not an afterthought? [Non-Functional, Spec §FR-005, §SC-003]
- [ ] CHK024 - Is the "prompt stays English; no new UI strings (so no locale changes)" separation stated? [Non-Functional, Spec §FR-008, §Assumptions]
- [ ] CHK025 - Is the "no new Chrome permission / no schema / no tool-list change" boundary stated? [Non-Functional, Spec §Phạm vi kỹ thuật]

## Dependencies & Assumptions

- [ ] CHK026 - Is the dependency on 004–008 being finished recorded, with 009 running last? [Dependency, Spec §Phụ thuộc]
- [ ] CHK027 - Are the assumptions (conditional guidance, English prompt, plan-fixed limits) validated as in-scope? [Assumption, Spec §Assumptions]

## Ambiguities & Conflicts

- [ ] CHK028 - Does any requirement still carry an unresolved placeholder or a vague adjective ("phình to", "gọn") without a metric? [Ambiguity]
- [ ] CHK029 - Is the `## Skills` requirement reconciled with the fact it already ships in 005 (verify vs. rebuild)? [Ambiguity, Spec §FR-002; plan §0]

## Notes

- Mark items `[x]` only after review confirms the requirement-quality criterion is satisfied.
- `/speckit.implement` reads checklist checkbox state as a gate and must not modify markers.
