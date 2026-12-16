# Feature Specification: Repository Feature Documentation

**Feature Branch**: `001-repo-feature-docs`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Viết folder docs để mô tả các chức năng của repo này" — create a `docs/` folder that describes the features of this repository.

## Clarifications

### Session 2026-12-16

- Q: Which natural language should the new `docs/` pages be written in? → A: Vietnamese.
- Q: Which parts of the repository should the `docs/` folder describe as "chức năng" — the product only, or also the developer tooling? → A: Product plus developer tooling.
- Q: How should the documentation be delivered — plain Markdown files, or Markdown plus a documentation-site setup? → A: Plain Markdown files.
- Q: How should the docs be broken up — one page per capability, a few grouped pages, or a single document? → A: One page per capability.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Newcomer understands what the product does (Priority: P1)

A person who just cloned the repository opens the `docs/` folder and, without reading the source code, learns what the product is, who it is for, and the major capability areas it ships. They can answer "what does this product do?", "what are its main parts?", and "where do I start?" from one place.

**Why this priority**: Discoverability is the entire point of the feature. If a newcomer cannot orient themselves from the docs folder, every other documentation page loses value because there is no entry point that leads to them.

**Independent Test**: Give a person with no prior knowledge of the repository only the `docs/` folder and 10 minutes; they can name the product's purpose and at least three major capability areas without asking anyone or opening `src/`.

**Acceptance Scenarios**:

1. **Given** a fresh clone and no prior context, **When** the reader opens the docs folder entry page, **Then** they find a one-paragraph description of the product, its intended user, and links to each capability area.
2. **Given** the entry page is open, **When** the reader follows any capability link, **Then** they land on a page that explains that capability in plain language and does not require reading code to understand it.
3. **Given** a capability page is open, **When** the reader looks for the next related topic, **Then** at least one relevant cross-link is present.

---

### User Story 2 - Extension user finds how a shipped feature behaves (Priority: P2)

A person who uses the extension but does not read code looks up how a specific user-facing behavior works — for example how much the agent may change on its own, how attachments or voice input work, which interface languages exist, or what data leaves the browser. Each shipped, user-facing capability has a page that explains its behavior and its limits.

**Why this priority**: User-facing behavior (permissions, privacy, languages, inputs) is what most readers actually come for. Without these pages the docs describe only the architecture, not the product.

**Independent Test**: For each first-release user-facing capability, a reader can locate its page and correctly describe its behavior and its boundaries after reading only that page.

**Acceptance Scenarios**:

1. **Given** the user wants to know how much the agent may change on its own, **When** they open the relevant page, **Then** the page states the default behavior, the modes, and which actions always require a person.
2. **Given** the user wants to know what data leaves the browser, **When** they open the privacy-related page, **Then** the page states what is collected, that it carries no identifier, and how it can be turned off.
3. **Given** the user wants a user-facing feature that exists, **When** they search the docs folder, **Then** exactly one page owns that feature and states its scope without contradicting another page.

---

### User Story 3 - Developer understands the browser control layer and its guarantees (Priority: P3)

A developer who will change or build on the browser control layer opens its documentation and learns what the layer does, the guarantees it makes, and how it relates to the agent above it — without first reverse-engineering the source.

**Why this priority**: The layer is the part of the repository with invariants that are easy to violate accidentally. Documenting them reduces the chance that a contributor breaks a guarantee. It is lower priority than the newcomer and user paths because the code itself is the fallback for developers.

**Independent Test**: A developer can state at least five of the layer's guarantees and the boundary between the layer and the agent, using only the docs folder.

**Acceptance Scenarios**:

1. **Given** the developer opens the layer overview, **When** they read it, **Then** they find what the layer is responsible for and what it deliberately does not do.
2. **Given** the developer reads the guarantees page, **When** they finish, **Then** they can list the layer's invariants and understand that the layer contains no model.

---

### User Story 4 - Docs stay truthful as the repository changes (Priority: P3)

A maintainer changing a feature can tell, from the docs themselves, which pages a change affects, so the docs can be updated in the same change and stop drifting from the product.

**Why this priority**: Documentation that silently becomes wrong is worse than none. Consistency with the product is what makes the folder trustworthy over time.

**Independent Test**: For a sampled set of recent feature changes, a maintainer can point to the exact docs page that a change would touch.

**Acceptance Scenarios**:

1. **Given** a feature's scope changes, **When** the maintainer looks at the owning page, **Then** they can identify the statements that must be updated.
2. **Given** the docs folder describes a capability that is not in the first release, **When** a reader opens that page, **Then** the page clearly states it is not yet available.

---

### Edge Cases

- A capability that is deliberately out of the first release (for example skills the model loads, site notes, saved memory, scheduled tasks, an MCP bridge) must not be described as available; it must be marked as not-yet-available or omitted.
- A capability that behaves differently in a developer-only context (the layer's test panel) must state that difference rather than implying the end-user behavior.
- Content that contains credentials, keys, tokens, or other secrets must never appear in the docs, including in examples.
- A topic already covered by an existing root-level page (README, CONTRIBUTING, PRIVACY, SECURITY, AGENTS) must be linked rather than duplicated, so the two cannot disagree.
- A page referenced from an entry point must exist; no capability link may lead to a missing page.
- When the repository is only available in one natural language for its docs, that choice must be stated so readers do not expect translations that do not exist.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The documentation MUST live in a single dedicated folder of plain Markdown files at the repository root (`docs/`) that a reader can open directly, without a build step, generator, or running server.
- **FR-002**: The folder MUST contain an entry page that states the product's purpose, its intended user, and an index of every capability area, with a working link to each.
- **FR-003**: The documentation MUST cover every capability area that ships in the first release: the browser control layer; the in-panel agent and its single conversation loop; model providers; permission modes; shortcuts; attachments and page uploads (images and text); saved files; voice input; the three interface languages; the on-page working indicator and its setting; and anonymous usage analytics with its opt-out and rating prompt. It MUST also cover the developer tooling that supports the product — the layer's test panel, the fixture pages and fixture server, and the automated checks the project runs — each with its own owning page under a developer section.
- **FR-004**: The documentation MUST give the browser control layer its own section that explains, in plain language, what the layer does, the boundary between the layer and the agent, and the layer's guarantees.
- **FR-005**: The documentation MUST state, in one place, which capabilities are deliberately not part of the first release, so readers are not misled.
- **FR-006**: Each user-facing capability page MUST state the behavior a user observes and the limits or exceptions that apply to it, in language a non-developer can follow.
- **FR-007**: The documentation MUST state what data leaves the browser, that the analytics carry no identifier, and how a user turns analytics off, and it MUST remain consistent with the repository's privacy page.
- **FR-008**: The documentation MUST NOT include credentials, keys, tokens, or other secrets in any page, example, or transcript.
- **FR-009**: Every page MUST be reachable from the entry page through at least one link, and the entry page's capability index MUST NOT link to a page that does not exist.
- **FR-010**: The documentation MUST NOT duplicate content that an existing root-level page already owns; where such content exists, the docs MUST link to it instead.
- **FR-011**: Each page MUST identify the single capability it owns so that two pages cannot describe the same capability differently.
- **FR-012**: The documentation MUST be written in Vietnamese and MUST state that language explicitly on the entry page, noting that the repository's existing root-level pages remain in English.
- **FR-013**: Capabilities that differ between the developer-only test panel and the end-user extension MUST state that difference explicitly.
- **FR-014**: The documentation MUST be structured so a maintainer can identify, from a page, which capability it documents, to support keeping the docs current.

### Key Entities *(include if feature involves data)*

- **Documentation Entry Page**: The root of the docs folder; holds the product description, intended user, language statement, and the index linking to every capability area.
- **Capability Page**: A page that owns exactly one capability of the product; states the observable behavior, the limits, and cross-links.
- **Browser Control Layer Section**: The group of pages describing the layer: what it does, its boundary with the agent, and its guarantees.
- **Out-of-Scope Registry**: The single location stating which capabilities are deliberately excluded from the first release.
- **Capability Area**: A named part of the product (for example "permission modes" or "voice input") that maps to exactly one owning page.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A person with no prior knowledge of the repository can name the product's purpose and at least three capability areas within 10 minutes using only the docs folder.
- **SC-002**: 100% of first-release capability areas listed in the entry page index resolve to an existing page.
- **SC-003**: 100% of first-release, user-facing capabilities have exactly one owning page that states its behavior and limits.
- **SC-004**: Every capability the product deliberately excludes from the first release appears in the out-of-scope registry, and no page presents an excluded capability as available.
- **SC-005**: A reader can determine what data leaves the browser, that it carries no identifier, and how to disable it, from the docs folder alone.
- **SC-006**: A developer can state at least five guarantees of the browser control layer after reading only the docs folder.
- **SC-007**: A maintainer can identify the single owning page for any sampled first-release capability, so a feature change maps to one page to update.
- **SC-008**: No page in the docs folder contains a credential, key, token, or other secret.

## Assumptions

- The documentation is written in Vietnamese, as chosen for this feature; the repository's existing root-level pages (README, CONTRIBUTING, PRIVACY, SECURITY, AGENTS) are in English, so the `docs/` folder is the one Vietnamese-language entry point and links to those pages for onboarding, contribution, privacy, and security rather than restating them.
- The documentation covers both the product (the browser control layer and the extension) and the developer tooling (the test panel, fixture pages and fixture server, and the automated checks), with the developer tooling gathered in its own section.
- The documentation uses one focused page per capability area with an entry-page index, rather than one long document or a few grouped pages.
- The documentation lives as plain Markdown files in a `docs/` folder at the repository root; no documentation site, generator, or hosted build is part of this feature.
- The scope is the product's first release; capabilities explicitly excluded from the first release are covered only by the out-of-scope registry, not by dedicated pages.
- The audience spans three groups — newcomers/contributors, end users of the extension, and developers of the browser control layer — and the entry page routes each group to its starting point.
- The existing root-level pages remain the owners of onboarding, contribution rules, privacy, and security reporting; the docs folder links to them rather than restating them.
- The repository's current feature set (as described in its guidance file) is an accurate and complete source for the capability inventory at the time these docs are written.
- External users cannot yet drive the layer or the agent from outside the extension, so the docs describe no external entry point as available.
