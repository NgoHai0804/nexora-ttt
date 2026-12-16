---

description: "Task list for Repository Feature Documentation"
---

# Tasks: Repository Feature Documentation

**Input**: Design documents from `/specs/001-repo-feature-docs/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/documentation-pages.md, quickstart.md

**Tests**: No test tasks are included. The feature specification does not request a TDD/test-first approach, and the deliverable is documentation content rather than executable code. Validation is performed by the `quickstart.md` scenarios (V1–V9) in the Polish phase.

**Organization**: Tasks are grouped by user story so each story can be implemented and validated independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Every task includes the exact file path it produces

## Path Conventions

- This feature adds a documentation tree at the repository root: `docs/`.
- All prose is Vietnamese; file names are stable English slugs (`contracts/documentation-pages.md` §2).
- No source directory under `src/` is touched.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the documentation tree and fix the naming that every later task depends on.

- [x] T001 Create the documentation tree `docs/`, `docs/features/`, `docs/browser-control/`, `docs/developer-tooling/` at the repository root per `plan.md` (Structure Decision) and `contracts/documentation-pages.md` §2
- [x] T002 [P] Fix the canonical slugs, titles, and section for every required page from `contracts/documentation-pages.md` §2 as the naming source for all later tasks

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared reference that the entry page links to and that every story must respect.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T003 [P] Create the out-of-scope registry in `docs/out-of-scope.md` listing every capability excluded from the first release (`data-model.md` Out-of-Scope Registry.excluded_capabilities), each with a one-line "what it is / not yet available" note

**Checkpoint**: Registry exists; the entry page in US1 now has a resolvable target.

---

## Phase 3: User Story 1 - Newcomer understands what the product does (Priority: P1) 🎯 MVP

**Goal**: A person opening `docs/` can learn what the product is, who it is for, the major capability areas (including the repository's developer tooling), and where to start.

**Independent Test**: Give a reader only `docs/` and 10 minutes; they can name the product's purpose and at least three capability areas without opening `src/`.

### Implementation for User Story 1

- [x] T004 [US1] Create the entry page `docs/README.md` with the product purpose, intended users, and the Vietnamese/English language note (`data-model.md` Documentation Entry Page.purpose, .language_note; `contracts/documentation-pages.md` §1)
- [x] T005 [US1] Add the capability index and the links to the existing root-level pages (`data-model.md` Documentation Entry Page.capability_index, .root_page_links), where every index entry is a relative link to a page in `contracts/documentation-pages.md` §2 (index contract)
- [x] T006 [US1] Add a short plain-language description of the product's main parts (the extension, the browser control layer, the developer tooling) to `docs/README.md`
- [x] T007 [P] [US1] Write `docs/developer-tooling/test-panel.md` describing the developer-only test panel (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T008 [P] [US1] Write `docs/developer-tooling/fixtures.md` describing the fixture pages and the fixture server (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T009 [P] [US1] Write `docs/developer-tooling/automated-checks.md` describing the automated checks and scenario sets (`data-model.md` Capability Page.owning_capability, .behavior, .limits)

**Checkpoint**: The entry page is complete and the developer-tooling pages exist; US1 is independently testable.

---

## Phase 4: User Story 2 - Extension user finds how a shipped feature behaves (Priority: P2)

**Goal**: Every shipped, user-facing capability of the extension has a page stating the behavior a user observes and the limits that apply.

**Independent Test**: For any first-release user-facing capability, a reader can locate its page and correctly describe its behavior and its boundaries after reading only that page.

### Implementation for User Story 2

- [x] T010 [P] [US2] Write `docs/features/agent-and-side-panel.md` for the in-panel agent and its single conversation loop (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T011 [P] [US2] Write `docs/features/model-providers.md` for model providers and how keys are supplied (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T012 [P] [US2] Write `docs/features/permission-modes.md` for how much the agent may change on its own and per-site rules, stating the default and the actions that always require a person (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T013 [P] [US2] Write `docs/features/shortcuts.md` for keyboard shortcuts (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T014 [P] [US2] Write `docs/features/attachments-and-uploads.md` for image/text attachments and uploading into pages (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T015 [P] [US2] Write `docs/features/saved-files.md` for saved files (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T016 [P] [US2] Write `docs/features/voice-input.md` for voice input through the supported voice models (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T017 [P] [US2] Write `docs/features/interface-languages.md` for the three interface languages (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T018 [P] [US2] Write `docs/features/working-indicator.md` for the on-page indicator and its setting (`data-model.md` Capability Page.owning_capability, .behavior, .limits)
- [x] T019 [P] [US2] Write `docs/features/usage-analytics.md` for anonymous usage analytics, the opt-out, and the rating prompt, stating what leaves the browser exactly as `PRIVACY.md` does (`data-model.md` Capability Page.owning_capability, .behavior, .limits)

**Checkpoint**: All first-release user-facing capabilities have an owning page; US2 is independently testable.

---

## Phase 5: User Story 3 - Developer understands the browser control layer and its guarantees (Priority: P3)

**Goal**: A developer can learn what the layer does, its boundary with the agent, and its guarantees without reverse-engineering the source.

**Independent Test**: A developer can state at least five of the layer's guarantees and the layer/agent boundary using only `docs/`.

### Implementation for User Story 3

- [x] T020 [P] [US3] Write `docs/browser-control/overview.md` for what the layer does and does not do, including that it contains no model (`data-model.md` Browser Control Layer Section.overview)
- [x] T021 [P] [US3] Write `docs/browser-control/guarantees.md` listing the layer's invariants so at least five can be named (`data-model.md` Browser Control Layer Section.guarantees)
- [x] T022 [P] [US3] Write `docs/browser-control/agent-boundary.md` for what belongs to the layer versus the agent (`data-model.md` Browser Control Layer Section.agent_boundary)

**Checkpoint**: The layer section is complete; US3 is independently testable.

---

## Phase 6: User Story 4 - Docs stay truthful as the repository changes (Priority: P3)

**Goal**: Each page owns exactly one capability, and no excluded capability is presented as available, so a change maps to one page.

**Independent Test**: For any sampled first-release capability, a maintainer can point to the single owning page; and no page presents an excluded capability as available.

### Implementation for User Story 4

- [x] T023 [US4] Audit every page under `docs/` so each states the single capability it owns (one "owns:" line per page, `data-model.md` Capability Page.owning_capability) and no two pages claim the same capability
- [x] T024 [US4] Cross-check the status of every capability page against `docs/out-of-scope.md` (`data-model.md` Capability Page.status) and remove or reword any page that presents an excluded capability as available
- [x] T025 [US4] Verify `docs/features/usage-analytics.md` does not contradict `PRIVACY.md` and states what leaves the browser, that it carries no identifier, and how to disable it

**Checkpoint**: Single ownership holds across the folder; US4 is independently testable.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Mechanical checks and end-to-end validation across all stories.

- [x] T026 [P] Run the link-integrity check from `quickstart.md` (V2) over `docs/` and fix every broken relative link
- [x] T027 [P] Run the secret scan from `quickstart.md` (V8) over `docs/` and remove any credential, key, token, or secret found
- [x] T028 [P] Run `pnpm prettier` and fix formatting in `docs/`
- [x] T029 Execute `quickstart.md` scenarios V1–V9 and record the results; confirm the scope check that no `src/` file or dependency changed

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories (the entry page in US1 links to the registry)
- **User Stories (Phase 3+)**: All depend on Foundational completion
  - US1 (P1) is the MVP and should be completed first
  - US2, US3, US4 can then proceed in parallel (if staffed) or in priority order
- **Polish (Phase 7)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: Can start after Foundational — no dependency on other stories
- **US2 (P2)**: Can start after Foundational — independent; the entry page index (US1) links to its pages
- **US3 (P3)**: Can start after Foundational — independent
- **US4 (P3)**: Depends on the content pages from US1, US2, US3 existing (it audits them)

### Within Each User Story

- Create the page, then add its cross-links; keep one owner per capability
- No test tasks are included (see Tests note above)

### Parallel Opportunities

- T002, T003 can run in parallel with T001's directory creation
- US1 pages: T007, T008, T009 are parallel (different files)
- All US2 pages: T010–T019 are parallel (different files)
- All US3 pages: T020–T022 are parallel (different files)
- Polish: T026, T027, T028 are parallel

---

## Parallel Example: User Story 2

```text
# Launch all user-facing capability pages together (different files):
Task: "Write docs/features/agent-and-side-panel.md per contracts/documentation-pages.md §1"
Task: "Write docs/features/model-providers.md per contracts/documentation-pages.md §1"
Task: "Write docs/features/permission-modes.md per contracts/documentation-pages.md §1"
Task: "Write docs/features/voice-input.md per contracts/documentation-pages.md §1"
Task: "Write docs/features/usage-analytics.md per contracts/documentation-pages.md §1"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (registry)
3. Complete Phase 3: User Story 1 (entry page + developer-tooling pages)
4. **STOP and VALIDATE**: run part of `quickstart.md` V1 for the entry page
5. The entry page is the demonstrable MVP: it orients a newcomer even before every capability page is written

### Incremental Delivery

1. Setup + Foundational → tree and registry ready
2. US1 → entry page orients readers (MVP)
3. US2 → user-facing feature pages
4. US3 → layer pages
5. US4 → single-ownership and truthfulness audit
6. Polish → link, secret, and formatting checks plus full `quickstart.md` run

### Parallel Team Strategy

With several writers:

1. Complete Setup + Foundational together
2. Then: Writer A → US1, Writer B → US2 (features), Writer C → US3 (layer)
3. US4 and Polish after the content pages exist

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps each task to a user story for traceability
- All `docs/` prose is Vietnamese; file names stay English slugs (`contracts/documentation-pages.md` §2)
- Do not present any excluded capability as available; the registry is the single source (`docs/out-of-scope.md`)
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
- Avoid: duplicating root-level page content, leaking secrets, dead index links, two pages claiming one capability
