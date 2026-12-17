# Requirements Quality Checklist: Script trang và cổng xác nhận

**Purpose**: "Unit tests for requirements" — kiểm tra chất lượng yêu cầu của spec 007 (không phải kiểm thử code).
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md) · [plan.md](../plan.md)
**Ownership**: Reviewer-owned. `[x]` nghĩa là người duyệt xác nhận tiêu chí chất lượng yêu cầu đã đạt; `[x]` KHÔNG có nghĩa là code đã xong. `/speckit.implement` đọc trạng thái này nhưng không tự đổi dấu.

## Requirement Completeness

- [x] CHK001 - Are all arguments of the `script` tool (world, target frame, limits) specified with defaults and bounds? [Completeness, Spec §FR-001, §FR-005]
- [x] CHK002 - Are the confirmation card's required contents (code, world, target tab/frame) fully enumerated? [Completeness, Spec §FR-003]
- [x] CHK003 - Are the result fields of a script run (value, exception, truncated, omitted, timing) documented? [Completeness, Spec §FR-005, §Key Entities]
- [x] CHK004 - Are requirements defined for both worlds (`isolated`, `main`) and how each affects page access? [Completeness, Spec §US3, §FR-001]
- [x] CHK005 - Are requirements stated for the receipt's named mechanism and world? [Completeness, Spec §FR-009]

## Requirement Clarity

- [x] CHK006 - Is "always confirm" quantified as "in every mode (Ask, Auto, site Allow) with no always-allow option"? [Clarity, Spec §FR-002]
- [x] CHK007 - Is the default world stated unambiguously (isolated unless the agent chooses main)? [Clarity, Spec §Assumptions]
- [x] CHK008 - Is "bounded" resolved to explicit time and size limits and where they are fixed? [Clarity, Spec §FR-005, §Assumptions; plan §4]
- [x] CHK009 - Is "che secret" defined to the layer's existing masking, not a new rule? [Clarity, Spec §FR-007]

## Requirement Consistency

- [x] CHK010 - Do the always-confirm rules agree across §FR-002, US2 and §SC-001? [Consistency, Spec §FR-002]
- [x] CHK011 - Do the `script` category and the "write action" classification agree between §FR-008 and the plan? [Consistency, Spec §FR-008; plan §1.2]
- [x] CHK012 - Are the `AGENTS.md` change (§FR-013) and the "devtools still off" constraint consistent? [Consistency, Spec §FR-013, §Assumptions]

## Acceptance Criteria Quality

- [x] CHK013 - Can "100% of runs ask the user" be objectively verified (a scenario with policy "never")? [Measurability, Spec §SC-001]
- [x] CHK014 - Is the stop-at-limit outcome measured within a bounded time and with a stated result field? [Measurability, Spec §SC-002]
- [x] CHK015 - Is "cut and stated" tied to a checkable result flag and text? [Measurability, Spec §SC-003]
- [x] CHK016 - Are the build/quality gates listed as pass conditions? [Measurability, Spec §SC-004]

## Scenario Coverage

- [x] CHK017 - Are primary (approve), alternate (main vs isolated) and refusal flows each covered by an acceptance scenario? [Coverage, Spec §US1, §US2, §US3]
- [x] CHK018 - Is the multi-frame path (a `ref` selecting a child frame) covered? [Coverage, Spec §Edge Cases]
- [x] CHK019 - Is Stop mid-run covered, including the layer detaching and reattaching later? [Coverage, Spec §FR-012, plan §1.11]

## Edge Case Coverage

- [x] CHK020 - Is a thrown script error defined as a result, not a layer failure? [Edge Case, Spec §Edge Cases]
- [x] CHK021 - Are non-JSON-serializable returns (functions, DOM nodes, cycles) specified to be named, not guessed? [Edge Case, Spec §Edge Cases]
- [x] CHK022 - Is a never-resolving promise specified to end at the time limit with a stated outcome? [Edge Case, Spec §Edge Cases]
- [x] CHK023 - Are detached debugger / closed tab / mid-run navigation specified to discard state cleanly? [Edge Case, Spec §FR-010]
- [x] CHK024 - Is repeated user refusal specified to prevent automatic retry workarounds? [Edge Case, Spec §Edge Cases]

## Non-Functional Requirements

- [x] CHK025 - Is the CSP independence of the execution channel stated? [Non-Functional, Spec §Edge Cases, §FR-004]
- [x] CHK026 - Is "no new Chrome permission" specified? [Non-Functional, Spec §FR-011]
- [x] CHK027 - Is page-script output specified to stay inside the page-content boundary? [Non-Functional, Spec §FR-007]

## Dependencies & Assumptions

- [x] CHK028 - Is the dependency on 004 (console/network/resource) recorded, and independence from 005/006? [Dependency, Spec §Phụ thuộc]
- [x] CHK029 - Are the assumptions (default world, meaning of "run console", controllable pages only) validated as in-scope? [Assumption, Spec §Assumptions]

## Ambiguities & Conflicts

- [x] CHK030 - Does any requirement still carry an unresolved placeholder or vague adjective without a metric? [Ambiguity]
