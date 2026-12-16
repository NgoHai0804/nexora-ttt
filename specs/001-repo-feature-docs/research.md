# Phase 0 Research: Repository Feature Documentation

**Feature**: `001-repo-feature-docs` | **Date**: 2026-12-16

This file records the decisions behind the plan. Each decision lists what was chosen, why, and what else was considered. All spec-level `[NEEDS CLARIFICATION]` items are already resolved by the Clarifications session in `spec.md`; the entries below turn those answers into planning decisions.

## Decision: Language of the documentation

- **Decision**: Write all `docs/` prose in Vietnamese; the existing root-level pages stay in English.
- **Rationale**: Chosen by the requester in the Clarifications session. Vietnamese is the requester's working language, so they can review and maintain the pages.
- **Alternatives considered**: English (matches every existing repo page and the code's identifiers, wider contributor reach) and bilingual English+Vietnamese (broadest reach but roughly doubles writing and maintenance). Both were rejected as not what the requester wanted for this feature.

## Decision: Delivery format

- **Decision**: Plain Markdown files only, with an entry page and cross-links. No static site generator, navigation config, or hosted build.
- **Rationale**: Chosen by the requester. Markdown renders directly on GitHub and in any editor, needs no build step, and matches the repository's existing documentation style.
- **Alternatives considered**: Markdown plus a static site (adds a config file, generator dependency, and maintenance) and Markdown plus rendered diagram images (adds binary assets to maintain). Rejected as unnecessary scope for a first pass.

## Decision: Page granularity and structure

- **Decision**: One focused page per capability area, plus one entry page that indexes every page.
- **Rationale**: Chosen by the requester. One owner per capability makes pages independently testable and independently updatable, which directly supports the "docs stay truthful" user story and the single-owner requirement (FR-011).
- **Alternatives considered**: A few grouped pages and a single comprehensive document. Both reduce file count but make a single page own several capabilities, hurting maintainability and discoverability.

## Decision: Scope of "features" to document

- **Decision**: Document the whole product (browser control layer + extension) and also the developer tooling (test panel, fixtures/fixture server, automated checks), with developer tooling in its own section.
- **Rationale**: Chosen by the requester; "chức năng của repo này" reads as everything the repository does, which includes the tooling that supports the product.
- **Alternatives considered**: Product only, and end-user features only. Rejected because they under-represent what the repository actually does.

## Decision: Source of truth for content

- **Decision**: Derive page content from the repository's own guidance (`AGENTS.md`) plus the existing root-level pages and the source layout, treating `AGENTS.md` as the authoritative capability inventory.
- **Rationale**: `AGENTS.md` already enumerates the first-release scope, the fixed design constraints, and the explicitly excluded features; using it avoids re-deriving facts from code and keeps the docs aligned with the project's stated design.
- **Alternatives considered**: Derive everything from reading `src/` (higher accuracy per detail but far higher effort and risk of documenting internals as features) and write from a blank slate (risks contradicting the project's own scope definitions).
- **Risk and mitigation**: Docs can drift from the product over time. Mitigation: one owning page per capability (FR-011, FR-014) so a change maps to a single page, and an out-of-scope registry so excluded features are stated once.

## Decision: Relationship to existing root-level pages

- **Decision**: Link to `README.md`, `CONTRIBUTING.md`, `PRIVACY.md`, `SECURITY.md`, and `AGENTS.md` instead of restating them; the privacy page and `PRIVACY.md` must not disagree.
- **Rationale**: Duplicated content is the most common way two documents silently contradict each other. Linking keeps a single owner per fact.
- **Alternatives considered**: Move all documentation into `docs/` and shrink the root pages. Rejected: it changes files outside the feature's scope and breaks existing conventions and tooling expectations.

## Decision: File naming

- **Decision**: Use stable English slugs for file names (e.g. `permission-modes.md`) while the page content is Vietnamese.
- **Rationale**: English slugs are convention-stable, easy to reference from other files and from tooling, and avoid non-ASCII in paths (which the repository's file guard treats carefully). The content-language rule is about prose, not paths.
- **Alternatives considered**: Vietnamese slugs (harder to type/reference, non-ASCII paths) and numbered slugs (less descriptive).

## Decision: Validation approach

- **Decision**: Validate by hand plus two cheap automated checks over `docs/`: a link-integrity check (every relative link in `docs/` resolves to a file that exists) and a secret scan (no keys/tokens/credentials). Formatting stays covered by the existing `pnpm prettier` check.
- **Rationale**: The success criteria are mostly about coverage, single ownership, and reader outcomes, which need human judgement; the two mechanical checks cost little and catch the two failure modes most likely to slip through (dead index links and leaked secrets).
- **Alternatives considered**: Full documentation build in CI (new tooling, rejected) and no automated checks (leaves dead links and secret leaks undetected).

## Open items

None. All spec clarifications are resolved and no `[NEEDS CLARIFICATION]` markers remain.
