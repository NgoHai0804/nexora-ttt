# Phase 1 Data Model: Repository Feature Documentation

**Feature**: `001-repo-feature-docs` | **Date**: 2026-12-16

This feature has no database. Its "data" is the structure of the `docs/` folder: the pages and how they relate. The entities below are the durable shapes the documentation must have, with the validation rules taken from the functional requirements.

## Entity: Documentation Entry Page

The single root page of the `docs/` folder.

- **Path**: `docs/README.md`
- **Fields**:
  - `product_name` — the product's name.
  - `purpose` — one paragraph on what the product is and who it is for.
  - `language_note` — states that the docs are written in Vietnamese and that the root-level pages remain in English (FR-012).
  - `capability_index` — the list of links to every capability page (FR-002).
  - `out_of_scope_link` — a link to the out-of-scope registry (FR-005).
  - `root_page_links` — links to `README.md`, `CONTRIBUTING.md`, `PRIVACY.md`, `SECURITY.md`, `AGENTS.md` (FR-010).
- **Relationships**: links to every Capability Page; links to the Out-of-Scope Registry; links to the root-level pages.
- **Validation rules**:
  - Every entry in `capability_index` resolves to an existing page (FR-009, SC-002).
  - `purpose` is understandable without opening `src/` (US1, SC-001).
  - `language_note` is present (FR-012).

## Entity: Capability Page

A page that owns exactly one capability area.

- **Path**: `docs/features/<slug>.md`, `docs/browser-control/<slug>.md`, or `docs/developer-tooling/<slug>.md`
- **Fields**:
  - `title` — the capability's name.
  - `owning_capability` — the single Capability Area this page owns (FR-011).
  - `audience` — who the page is for (end user, developer, or contributor).
  - `behavior` — what a user observes the capability does (FR-006).
  - `limits` — the boundaries, exceptions, or mode differences that apply (FR-006, FR-013).
  - `status` — one of `available` (ships in the first release) or `not-in-first-release` (FR-005).
  - `cross_links` — at least one link to a related page (US1 AS3).
  - `owner_map_hint` — a way to tell which capability the page documents, so a change maps to one page (FR-014).
- **Relationships**: belongs to exactly one Capability Area; linked from the entry page; may link to other Capability Pages.
- **Validation rules**:
  - Exactly one `owning_capability`; two pages MUST NOT own the same capability with differing text (FR-011).
  - No field contains a credential, key, token, or secret (FR-008, SC-008).
  - `status = not-in-first-release` is only used when the page is the out-of-scope registry; capability pages for excluded features do not exist as separate pages (Assumptions, Edge Cases).

## Entity: Capability Area

A named part of the product that maps to exactly one owning page.

- **Fields**:
  - `name` — e.g. "permission modes", "voice input", "browser control layer".
  - `section` — one of `features`, `browser-control`, `developer-tooling`.
  - `first_release` — whether it ships in the first release.
- **Included areas (first release, from spec FR-003)**:
  - Product: the in-panel agent and its single conversation loop; model providers; permission modes; shortcuts; attachments and page uploads; saved files; voice input; interface languages; the on-page working indicator and its setting; anonymous usage analytics with opt-out and rating prompt.
  - Layer: the browser control layer (overview, guarantees, boundary with the agent).
  - Developer tooling: the test panel; fixtures and the fixture server; the automated checks.
- **Validation rules**: each area appears in the entry page index exactly once and is owned by exactly one page.

## Entity: Browser Control Layer Section

The group of pages describing the layer.

- **Path**: `docs/browser-control/`
- **Fields**: `overview` (responsibility and non-responsibility), `guarantees` (the invariants), `agent_boundary` (what belongs to the layer vs the agent).
- **Relationships**: a Capability Area subset; linked from the entry page.
- **Validation rules**: a developer can name at least five guarantees from these pages alone (SC-006); states that the layer contains no model (US3 AS2).

## Entity: Out-of-Scope Registry

The single page listing capabilities deliberately excluded from the first release.

- **Path**: `docs/out-of-scope.md`
- **Fields**: `excluded_capabilities` — each with a one-line description of what it is and that it is not yet available.
- **Known entries (from the repository's guidance)**: skills the model loads; site notes; saved memory; the in-page Stop pill; PDF and Office parsing; the text tool-call parser; scheduled tasks; conversation import; an MCP bridge; browsers other than Chrome and Edge; a planner/navigator design; several cooperating agents.
- **Relationships**: linked from the entry page.
- **Validation rules**: every excluded capability appears here; no other page presents an excluded capability as available (FR-005, SC-004).

## State transitions

There is no runtime state. The only lifecycle is documentation maintenance:

- A capability moves from `not-in-first-release` (listed in the registry) to `available` (given its own Capability Page) when it ships — the registry entry is removed in the same change.
- When a capability's behavior changes, exactly its `owning_capability` page is updated (FR-014).

## Scale assumptions

~10 product capability pages, ~3 layer pages, ~3 developer-tooling pages, 1 entry page, 1 registry → roughly 15–18 files. This is a hand-maintained size; no pagination or index generation is needed.
