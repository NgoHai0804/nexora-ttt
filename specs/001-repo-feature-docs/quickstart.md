# Quickstart Validation: Repository Feature Documentation

**Feature**: `001-repo-feature-docs` | **Date**: 2026-12-16

This guide proves the feature works end-to-end. It uses only the produced `docs/` folder and standard tools; it introduces no implementation. Prerequisites: a clone of the repository and PowerShell (the repository's default Windows shell).

## Prerequisite

- The `docs/` folder exists at the repository root with the pages listed in `contracts/documentation-pages.md`.

## Validation V1 — Entry page orients a newcomer (SC-001)

1. Open `docs/README.md` and read only it (plus the pages it links to).
2. Confirm it states the product's purpose, its intended users, and that the docs are in Vietnamese.
3. Confirm the index links to every capability area.

**Expected**: within 10 minutes a person with no prior knowledge can name the product's purpose and at least three capability areas.

## Validation V2 — Every index link resolves (SC-002, FR-009)

Run from the repository root:

```powershell
$root = "docs"
$bad = @()
Get-ChildItem -Path $root -Recurse -Filter *.md | ForEach-Object {
  $file = $_
  Select-String -Path $file.FullName -Pattern '\]\(([^)#]+\.md)' -AllMatches | ForEach-Object {
    $_.Matches | ForEach-Object {
      $rel = $_.Groups[1].Value
      $target = Join-Path $file.DirectoryName $rel
      if (-not (Test-Path -LiteralPath $target)) { $bad += "$($file.FullName) -> $rel" }
    }
  }
}
if ($bad.Count -eq 0) { "OK: all doc links resolve" } else { "BROKEN:`n" + ($bad -join "`n") }
```

**Expected**: `OK: all doc links resolve`.

## Validation V3 — One owner per capability (SC-003, FR-011)

1. For each capability in the entry page index, open its page and confirm it states the single capability it owns.
2. Confirm no second page claims the same capability with different text.

**Expected**: every first-release capability has exactly one owning page.

## Validation V4 — Excluded capabilities are not presented as available (SC-004, FR-005)

1. Open `docs/out-of-scope.md` and confirm it lists the excluded capabilities.
2. Search the rest of `docs/` for those names and confirm none describes one as available.

```powershell
Select-String -Path "docs\*.md","docs\**\*.md" -Pattern "skills|site notes|saved memory|Stop pill|PDF|scheduled tasks|MCP" -SimpleMatch
```

**Expected**: matches appear in a "not in the first release" context, never as an available feature.

## Validation V5 — Privacy statement is findable and consistent (SC-005, FR-007)

1. From the entry page, reach the analytics page (`docs/features/usage-analytics.md`).
2. Confirm it states what leaves the browser, that it carries no identifier, and how to disable it.
3. Compare with `PRIVACY.md`; the two must not disagree.

**Expected**: the reader can answer all three points from `docs/` alone.

## Validation V6 — Layer guarantees are stated (SC-006)

1. Open `docs/browser-control/guarantees.md` and `docs/browser-control/overview.md`.
2. Confirm at least five guarantees can be listed and that the layer is stated to contain no model.

**Expected**: a developer can list at least five guarantees using the docs alone.

## Validation V7 — A change maps to one page (SC-007, FR-014)

1. Pick a first-release capability and find its page from the entry index.
2. Confirm the page clearly identifies the capability it owns.

**Expected**: a maintainer can point to the single page a feature change would touch.

## Validation V8 — No secrets in the docs (SC-008, FR-008)

```powershell
Select-String -Path "docs\*.md","docs\**\*.md" -Pattern "api[_-]?key|secret|token|password|sk-|Bearer "
```

**Expected**: no credential, key, token, or secret appears in any page, example, or transcript.

## Validation V9 — Formatting passes the existing check (repository convention)

```powershell
pnpm prettier
```

**Expected**: `docs/` files are formatted with no changes required.

## Done

All V1–V9 pass → the feature meets its success criteria and is ready to be implemented via `/speckit.tasks` and `/speckit.implement`.
