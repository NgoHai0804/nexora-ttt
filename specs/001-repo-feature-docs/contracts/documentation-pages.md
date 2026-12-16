# Contract: Documentation Pages

**Feature**: `001-repo-feature-docs` | **Date**: 2026-12-16

This feature's external interface is what a reader sees: the set of pages in `docs/` and the shape each page must have. This contract fixes that interface so the pages can be validated independently. It does not prescribe prose.

## 1. Page shape contract

Every page under `docs/` MUST:

- Start with a single top-level heading (`# ...`) that names the page.
- Be written in Vietnamese.
- State which single capability it owns, so two pages cannot describe one capability differently (FR-011).
- State the behavior a user observes and the limits or exceptions that apply (FR-006).
- Contain no credential, key, token, or other secret (FR-008).
- Link to at least one related page (US1 AS3).

A page that documents the browser control layer MUST additionally state what the layer does not do, and that the layer contains no model.

A page under `docs/features/` that a user reads MUST be understandable without opening `src/`.

## 2. Required page set (the index contract)

The entry page `docs/README.md` MUST link to exactly these pages, and every link MUST resolve (FR-009, SC-002):

| Section | Path | Owns |
|---|---|---|
| Entry | `docs/README.md` | Product purpose, intended users, language note, index, links to root pages |
| Features | `docs/features/agent-and-side-panel.md` | The in-panel agent and its single conversation loop |
| Features | `docs/features/model-providers.md` | Model providers |
| Features | `docs/features/permission-modes.md` | How much the agent may change on its own; per-site rules |
| Features | `docs/features/shortcuts.md` | Keyboard shortcuts |
| Features | `docs/features/attachments-and-uploads.md` | Attachments and page uploads |
| Features | `docs/features/saved-files.md` | Saved files |
| Features | `docs/features/voice-input.md` | Voice input |
| Features | `docs/features/interface-languages.md` | Interface languages |
| Features | `docs/features/working-indicator.md` | On-page indicator and its setting |
| Features | `docs/features/usage-analytics.md` | Anonymous usage analytics, opt-out, rating prompt |
| Layer | `docs/browser-control/overview.md` | What the layer does and does not do |
| Layer | `docs/browser-control/guarantees.md` | The layer's invariants |
| Layer | `docs/browser-control/agent-boundary.md` | Boundary between layer and agent |
| Dev tooling | `docs/developer-tooling/test-panel.md` | The developer-only test panel |
| Dev tooling | `docs/developer-tooling/fixtures.md` | Fixture pages and fixture server |
| Dev tooling | `docs/developer-tooling/automated-checks.md` | The automated checks |
| Registry | `docs/out-of-scope.md` | Capabilities excluded from the first release |

The set MAY gain or lose pages as the product changes; when it does, the entry page index and this contract are updated together.

## 3. Link contract

- All links inside `docs/` MUST be relative and MUST resolve to a file that exists in the repository (FR-009).
- Links to root-level pages MUST point to the existing root files (`README.md`, `CONTRIBUTING.md`, `PRIVACY.md`, `SECURITY.md`, `AGENTS.md`) rather than restating their content (FR-010).

## 4. Content-source contract

- The canonical capability inventory is the repository guidance file `AGENTS.md`; the docs MUST NOT present an excluded capability as available (FR-005, SC-004).
- Anything the docs say about data leaving the browser MUST agree with the repository's privacy page (FR-007).

## 5. Out of contract (explicitly not provided)

- No build step, static site, generator configuration, or hosted deployment.
- No external entry point to the layer or the agent is described as available.
- No dedicated page is created for a capability that is excluded from the first release; those live only in the registry.
