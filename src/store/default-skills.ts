// The skills the extension ships: short, one-job guides the model may load on a matching site. They are seeded into
// the store once as source 'builtin' (spec 012), stay on until the user turns one off, and are guidance only — they
// never change the run's tools or the user's permissions. Each body is kept well under the store's body limit and
// ends with a "Tình huống dừng" (when to stop) section.

/** A skill the extension ships: the same fields the store saves, without an id or state. */
export interface BuiltinSkill {
  name: string;
  description: string;
  body: string;
  userInvocable: boolean;
  modelInvocable: boolean;
  /** The sites (siteOf keys) it applies to. */
  siteScope: string[];
}

/** The shared stop conditions for every Sheets skill: never loop, never probe real data, hand over the user's steps. */
const SHEETS_STOP = `## Tình huống dừng (when to stop)

- The grid is a canvas: if a read returns no cells, do not press around the grid. Use the URL read path once; if it
  still shows nothing, stop and tell the user the values could not be read.
- Never repeat the same call after it changed nothing: look again, and if it still will not work, stop and say what is
  unverified instead of trying again.
- Signing in, share requests, 2FA and script authorisation are the user's steps: hand them over.`;

const READ = `# Google Sheets — reading (one job: get values out)

The grid is a canvas: a snapshot of the loaded editor shows menus and toolbars but no cell values. Read through the
URL, never by pressing the grid.

## Recognize the editor
- The address is docs.google.com/spreadsheets/d/<ID>/edit#gid=<GID>.
- Before acting, check it is a spreadsheet, not a Doc: Docs also live on docs.google.com.

## Read a tab once
- navigate to https://docs.google.com/spreadsheets/d/<ID>/gviz/tq?tqx=out:html&sheet=<TAB> then snapshot: a real table
  holds the data. This is the primary read; do it once.
- htmlview (…/d/<ID>/htmlview) renders the whole sheet as text plus the tab names — best to explain a sheet.
- Tab names: the navigation 'Sheet tab bar' lists one button per tab, in order.

## Read part of a tab (gviz tq=)
- Column letters, not headers: tq=select A,B where B is not null; limit/offset; count(A); group by.
- URL-encode spaces (%20) and quotes (%27). A bad query returns a JSON error, not a broken sheet.

## Traps
- out:csv / out:json / export start a download, they do not render — say 'download started'.
- gviz collapses duplicate rows ('… (18 duplicate lines)') and drops empty trailing columns: count with select count(A).
- edit#sheet=Name falls back to gid=0; in the editor use the tab button or gid=.
- Do not read values from the screen or pixels: use gviz, htmlview, or the formula bar.

## Done evidence
- A read is proven by the returned table or text, not by a screenshot.
`;

const WRITE = `# Google Sheets — writing (one job: change a few cells, then prove it)

The grid is a canvas: type into the cell editor, never 'set' the canvas (it is not editable).

## Recognize the editor
- …/spreadsheets/d/<ID>/edit#gid=<GID>; confirm it is a spreadsheet, not a Doc (same host).

## Select the cell, then write
1. navigate to …/edit#gid=<GID>&range=B12 so the Name Box reads B12 and the cell is focused (one fragment).
2. type the value — with the grid focused this opens the in-cell editor.
3. Commit with Enter (down) or Tab (right, stays in entry mode).

## Name Box, the reliable selector
- click the box, then Control+A, type, Enter. A bare 'set' appends (A1 + B30 gives A1B30, an invalid range).
- If text lands in the cell instead of the box, press Escape (no write) and re-check the box.

## Bulk fill (up to about 20 cells)
- Select J40:J45, put the value in J40, press Ctrl+D (fill down) — one keystroke. Ctrl+R fills right.
- Ctrl+Enter inserts a newline; it does not fill a range. Alt+Enter is the in-cell newline.
- Above about 20 cells, use Apps Script instead of clicking cell by cell (see the advanced skill).

## Done evidence — always read back
- After a write, re-read the same cell with gviz or by re-jumping to the range and reading the formula bar. Focus can
  move to the next cell after commit, so never assume.
- Trust a landed write only from: a POST save request, 'Document status: Saving…', the Name Box advancing, and the
  formula bar holding the new value — never from a keystroke receipt alone.
- Ctrl+Z may do nothing after a mouse action: if unsure, undo via the toolbar and re-read.
`;

const ADVANCED = `# Google Sheets — pivot, slicer, conditional formatting (one job: build a native object)

Native objects are UI-only at creation; for unattended work prefer a script or a formula. Select the range first.

## Pivot table — Insert, then Pivot table (mnemonic p)
- It is not under Data (that has the group-by and filter views). Fastest: Alt+/ then type 'pivot'.
- Select the source range before opening; Data range is pre-filled. 'New sheet' (default) creates 'Pivot Table 1',
  switches tab and changes gid — re-snapshot, earlier refs are stale.
- The 'Pivot table editor' sidebar: the Rows/Columns/Values/Filters 'Add' menus list header names, not letters. The
  formula bar mirrors each pill ('SUM of Amount') — a readback without a screenshot.
- No PivotTable class in Apps Script: reproduce with a QUERY formula (select … group by A pivot B).

## Slicer — Data, then Add a slicer (mnemonic j)
- This one is under Data. Pre-select the range. Bind with the Column list, then choose a header; the card reads
  'Status: All'.
- 'Apply to pivot tables' is on by default: it filters every pivot and QUERY/FILTER output — the usual cause of a
  inscrutable filtered pivot.
- No Slicer class: reproduce with a validated dropdown cell plus FILTER/QUERY.

## Conditional formatting — Format, then Conditional formatting (mnemonic f)
- 'Apply to range' is pre-filled. Two tabs: 'Single color' (presets take a bare value) and 'Color scale' (no formula,
  no colour picking — the automation-friendly path; defaults then Done is a valid rule).
- The 'Value or formula' box is shared and never clears: always Control+A then type (a plain set appends).
- A typed greater-than or less-than sign arrives as an HTML entity and Sheets reads it as text, so the rule stays
  '(invalid)'. Use a preset, an operator-free formula, or Apps Script (whenNumberGreaterThan).
- Readback: the rule pill (… D2:D6) or the colour-scale text 'white to #57bb8a, close to dark cyan'.

## Tình huống dừng (when to stop)

- Never probe on real data: use a far-off empty cell, and never delete or clear as a test.
- setConditionalFormatRules replaces every rule — confirm before it; append with the existing list.
- Deleting a pivot's tab deletes the pivot. If a dialog or consent screen appears, hand it to the user.
- Never repeat the same call: look again, and if it still will not work, stop and say what is unverified.`;

const COLAB = `# Google Colab — editing and running a cell (one job: one cell, then prove it)

## Recognize the editor
- The address is colab.research.google.com/…; the notebook is a list of cells, each with a title line and a code
  editor. A cell's identity is its position and the neighbouring text, not a stable ref.

## Locate the right cell
- Find the cell by its title or the text just above or below it. Two cells can hold the same code — pick the one the
  user meant and say which (for example, 'the cell titled …').
- click the cell's editor area so focus is in it; confirm the active cell before typing.

## Edit
- Control+A then type, or click into the line and type. The editor shows the new text; do not run unless asked.

## Run (only when the task asks for it)
- Run with the cell's play button or Shift+Enter. The run starts a new execution — an old output or the click itself
  proves nothing.
- Verify the new run from that cell's own output and its execution indicator. A disconnected runtime must be
  reconnected first (a user step when it needs sign-in); do not claim a result you did not see.

## Done evidence
- State the new output or the new execution state of that cell. If the run produced nothing yet, say it is unverified.

## Tình huống dừng (when to stop)

- If two cells are indistinguishable, ask which one before editing rather than guessing.
- If the runtime is disconnected and reconnecting is the user's step, hand it over.
- Never repeat the same call: look again, and if it still will not work, stop and say what is unverified.`;

export const BUILTIN_SKILLS: BuiltinSkill[] = [
  {
    name: 'google-sheets-read',
    description:
      'Read values from a live Google Sheets tab. The grid is a canvas with no cells in the snapshot, so read through the URL (gviz or htmlview) instead of the screen. Inspect structure, read cells or a tab, or query with gviz.',
    body: `${READ}${SHEETS_STOP}`,
    userInvocable: true,
    modelInvocable: true,
    siteScope: ['docs.google.com'],
  },
  {
    name: 'google-sheets-write',
    description:
      'Write a few cells in a live Google Sheets tab and prove it: select via the URL range fragment, type into the cell editor, commit, then read the cell back. Set values, fill a row or column, or paste data.',
    body: `${WRITE}${SHEETS_STOP}`,
    userInvocable: true,
    modelInvocable: true,
    siteScope: ['docs.google.com'],
  },
  {
    name: 'google-sheets-advanced',
    description:
      'Build a pivot table, slicer or conditional formatting in Google Sheets, or reproduce it with a formula or script. Covers the traps: pivot under Insert, slicer under Data, the operator escaping, and Apply to pivot tables.',
    body: ADVANCED,
    userInvocable: true,
    modelInvocable: true,
    siteScope: ['docs.google.com'],
  },
  {
    name: 'google-colab',
    description:
      'Edit or run one cell in a Google Colab notebook: find the cell by its title or neighbours, confirm focus, and verify a new run from that cell own output (an old output proves nothing). Use on colab.research.google.com.',
    body: COLAB,
    userInvocable: true,
    modelInvocable: true,
    siteScope: ['colab.research.google.com'],
  },
];
