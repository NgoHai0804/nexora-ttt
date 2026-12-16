# Implementation Plan: Repository Feature Documentation

**Branch**: `001-repo-feature-docs` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

Create a `docs/` folder of plain Markdown pages (written in Vietnamese) that describe what this repository does. The folder has a single entry page with an index, one focused page per capability area, a dedicated section for the browser control layer, a section for the developer tooling, and one registry page listing capabilities deliberately excluded from the first release. The work is content-only: no new runtime code, no documentation site, no build step. Primary requirement: a newcomer can orient themselves and find any capability's behavior and limits from `docs/` alone, without reading `src/`.

## Technical Context

**Language/Version**: Markdown (GitHub-flavored); no programming language or runtime is introduced by this feature.

**Primary Dependencies**: None added. The feature relies only on the repository's existing Markdown tooling (Prettier formats `*.md`).

**Storage**: Files committed to the Git repository under `docs/`. No database or external storage.

**Testing**: Manual review against `specs/001-repo-feature-docs/checklists/requirements.md`; link-integrity check across `docs/`; secret scan of `docs/`; the repository's existing `pnpm prettier` formatting check. No automated documentation build is introduced.

**Target Platform**: GitHub web UI and any Markdown editor or IDE preview. Readers open files directly; no server runs.

**Project Type**: Documentation content within an existing single-package repository (a Chrome extension built with WXT). This feature adds a docs tree; it does not change the product's source layout.

**Performance Goals**: N/A for run-time. The only goal is reader time: the entry page must orient a first-time reader in under 10 minutes (SC-001).

**Constraints**: Vietnamese prose; one owning page per capability; no credentials/secrets; no duplication of existing root-level pages (link instead); plain Markdown with no build step; every index link resolves.

**Scale/Scope**: Roughly 15–18 short pages: 1 entry page, ~10 product capability pages, ~3 browser-control-layer pages, ~3 developer-tooling pages, and 1 out-of-scope registry.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

The project constitution at `.specify/memory/constitution.md` is still the unratified placeholder template: every principle and governance field is an unfilled `[PLACEHOLDER]`. No project-specific gates are therefore defined or enforceable at this time.

- Gate result: **PASS** (no defined constraints violated; nothing to enforce).
- Note: No `[NEEDS CLARIFICATION]` markers remain in the spec, so there is no gate failure from unresolved clarification.
- Recommendation: run `/speckit.constitution` to ratify real principles; until then this gate is advisory only.

## Project Structure

### Documentation (this feature)

```text
specs/001-repo-feature-docs/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   └── documentation-pages.md
├── checklists/
│   └── requirements.md  # Spec quality checklist (/speckit.specify output)
├── spec.md              # Feature spec (/speckit.specify output)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

This feature adds a documentation tree at the repository root. No existing source directories change.

```text
docs/
├── README.md                       # Entry page: purpose, intended users, language note, index, out-of-scope link
├── features/                       # Product capability pages (one page per capability)
│   ├── agent-and-side-panel.md     # The in-panel agent and its single conversation loop
│   ├── model-providers.md          # Model providers and how keys are supplied
│   ├── permission-modes.md         # How much the agent may change on its own; per-site rules
│   ├── shortcuts.md                # Keyboard shortcuts
│   ├── attachments-and-uploads.md  # Image/text attachments and uploading into pages
│   ├── saved-files.md              # Saved files
│   ├── voice-input.md              # Voice input via the supported voice models
│   ├── interface-languages.md      # The three interface languages
│   ├── working-indicator.md        # On-page indicator and its setting
│   └── usage-analytics.md          # Anonymous usage analytics, opt-out, and the rating prompt
├── browser-control/                # The browser control layer section
│   ├── overview.md                 # What the layer does and does not do
│   ├── guarantees.md               # The layer's invariants
│   └── agent-boundary.md           # The boundary between the layer and the agent
├── developer-tooling/              # Developer tooling section
│   ├── test-panel.md               # The layer's developer-only test panel
│   ├── fixtures.md                 # Fixture pages and the fixture server
│   └── automated-checks.md         # The automated checks and scenario sets
└── out-of-scope.md                 # Registry of capabilities deliberately excluded from the first release
```

**Structure Decision**: A single `docs/` folder at the repository root, organized into three topic sections (`features/`, `browser-control/`, `developer-tooling/`) plus an entry page and an out-of-scope registry. File names use stable English slugs while all prose is Vietnamese, so links stay readable and the pages remain easy to reference from other files; the language rule (Vietnamese content) is enforced by the spec, not by the file names. Existing root-level pages (`README.md`, `CONTRIBUTING.md`, `PRIVACY.md`, `SECURITY.md`, `AGENTS.md`) keep their ownership and are linked from the entry page rather than copied.

## Complexity Tracking

> No Constitution Check violations. This section is intentionally empty.
