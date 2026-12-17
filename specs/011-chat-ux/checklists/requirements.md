# Specification Quality Checklist: Cải thiện khung trò chuyện (Markdown, trình tự, hỏi đáp, auto approve)

**Purpose**: Validate specification completeness and quality before proceeding to implementation
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)

**Note**: Reviewer-owned. Mark `[x]` only when the reviewer confirms the criterion is satisfied.

## Content Quality

- [ ] No implementation details (languages, frameworks, APIs)
- [ ] Focused on user value and business needs
- [ ] Written for non-technical stakeholders
- [ ] All mandatory sections completed

## Requirement Completeness

- [ ] No [NEEDS CLARIFICATION] markers remain
- [ ] Requirements are testable and unambiguous
- [ ] Success criteria are measurable
- [ ] Success criteria are technology-agnostic (no implementation details)
- [ ] All acceptance scenarios are defined
- [ ] Edge cases are identified
- [ ] Scope is clearly bounded
- [ ] Dependencies and assumptions identified

## Feature Readiness

- [ ] All functional requirements have clear acceptance criteria
- [ ] User scenarios cover primary flows
- [ ] Feature meets measurable outcomes defined in Success Criteria
- [ ] No implementation details leak into specification

## Feature-specific

- [ ] Markdown: the set of model/agent text rendered as Markdown is explicit; page text/extension strings are excluded; sanitisation stays unchanged
- [ ] Transcript: the removed element ("Worked for" grouping frame) and step ordering are unambiguous; transient status line specified
- [ ] ask_user: backwards compatibility (no options), `multiple`, free-text, keyboard, and option limits are specified
- [ ] ask_user: layer invariants in AGENTS.md are stated to stay unchanged
- [ ] Auto approve: bound to the existing Auto mode (no new permission level); icon next to the mic, visible when the mic is hidden; first-run notice specified
- [ ] Boundaries: no change to `PermissionMode`, storage schema, manifest/permissions, npm dependencies

## Sign-off (human)

- [ ] Reviewer has read spec.md, plan.md and tasks.md
- [ ] Reviewer approves the spec for implementation

**Signed by**: _(chưa)_ · **Date**: _(chưa)_

## Notes

- The Sign-off block is **human-only**; an agent never signs it.
- This spec touches `src/browser-control/**` (only to extend `ask_user`); the layer's invariants must be re-checked at review.
- Four changes are bundled into one spec; execute as separate branches/PRs (A Markdown → B transcript → C ask_user → D auto-approve).
