// The Google Sheets skills: reading, writing, and native objects, with the keyboard map and stop rules they share.
import type { BuiltinSkill } from './types';

/** The shared stop conditions for every Sheets skill: never loop, never probe real data, hand over the user's steps. */
const SHEETS_STOP = `## When to stop

- The grid is a canvas: if a read returns no cells, do not press around the grid. Use the read script once; if it still
  shows nothing, stop and tell the user the values could not be read.
- Never repeat a call that changed nothing. Look again; if it still will not work, stop and say what is unverified
  rather than trying a third time.
- Sign-in, share requests, 2FA and Apps Script authorisation are the user's steps: hand them over.
- Never touch data you were not asked to change: do not clear, delete or overwrite a cell you are unsure about.`;

/** Sheets keyboard shortcuts worth using; the Name Box (Ctrl+J) is how the agent moves without navigating. */
const SHEETS_KEYS = `## Keyboard shortcuts (use them to move)
- Ctrl+J focuses the Name Box: type a cell or a range (B2, A1:E3) and Enter selects it. Move this way, in place.
- Enter down · Tab right · arrows step · Ctrl+Arrow to the edge of the data · Ctrl+Home / Ctrl+End start / end of sheet.
- Enter and Tab end an entry and move the cell; in type a newline is Enter (down) and a tab is Tab (right).
- Ctrl+Space column · Shift+Space row · Ctrl+A all · Ctrl+Shift+Arrow to the edge · Alt+Shift+Q quicksum of the selection.
- Ctrl+D fill down · Ctrl+R fill right · Ctrl+Enter fill every selected cell · Alt+Enter a new line inside a cell.
- Ctrl+Alt+= inserts rows or columns (with one selected) · Ctrl+Alt+- deletes it · Ctrl+Shift+L toggles the filter.
- F2 edits the cell · Ctrl+Z undo · Delete clears · Ctrl+\\ clears the format · Ctrl+H find and replace.
- Ctrl+B / I / U bold, italic, underline · Alt+Shift+5 strikethrough · Ctrl+Shift+E / L / R centre, left, right.
- Ctrl+Shift+1…6 number, time, date, currency, percent, scientific · Ctrl+; date · Ctrl+Shift+; time.
- Formulas: F4 toggles $A$1 · Ctrl+\` shows all formulas · Ctrl+Shift+Enter makes an array formula.
- Ctrl+Alt+M comment · Shift+F2 note · Ctrl+Alt+T turns the range into a table · Ctrl+Alt+Shift+H version history.
- Shift+F11 new sheet · Ctrl+PageDown or Alt+ArrowDown next sheet · Alt+Shift+K sheet list · Ctrl+/ every shortcut.
`;

/**
 * The read scripts, shared by the Sheets read and write skills. They fetch the tab's gviz JSON from inside the page, so
 * no address change is needed and an edit in progress is not disturbed. Every script run shows the user a card first.
 */
const SHEETS_SCRIPT = `## Read with the script tool (one call, no navigation)

- The script runs in the page, so its fetch is same-origin: it reads a private sheet the user can open. It always shows
  the user a card first, so make one call per read.
- Current tab (gid from the hash) → a grid of values:
\`\`\`js
(async () => {
  const id = location.pathname.split('/')[3];
  const gid = new URLSearchParams(location.hash.slice(1)).get('gid') || '0';
  const url = 'https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?tqx=out:json&gid=' + gid;
  const text = await (await fetch(url, { credentials: 'include' })).text();
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (json.status === 'error') return { error: json.errors };
  const cell = c => (c == null ? '' : c.f != null ? c.f : c.v);
  return { gid, cols: json.table.cols.map(c => c.label), rows: json.table.rows.map(r => (r.c || []).map(cell)) };
})();
\`\`\`
- Several tabs in one call (put the names from the Sheet tab bar in the list) → an object per tab:
\`\`\`js
(async () => {
  const names = ['Sheet1', 'Data'];
  const id = location.pathname.split('/')[3];
  const base = 'https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?tqx=out:json&sheet=';
  const cell = c => (c == null ? '' : c.f != null ? c.f : c.v);
  const out = {};
  for (const name of names) {
    const text = await (await fetch(base + encodeURIComponent(name), { credentials: 'include' })).text();
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    out[name] = json.status === 'error'
      ? { error: json.errors }
      : { cols: json.table.cols.map(c => c.label), rows: json.table.rows.map(r => (r.c || []).map(cell)) };
  }
  return out;
})();
\`\`\`
- A gviz query narrows it: append &tq=select A,B where B is not null (URL-encode a space as %20, a quote as %27).
- The result is capped at 20,000 characters and depth 6; a large sheet comes back truncated, so narrow it with tq=.
`;

const READ = `# Google Sheets — reading values (one job: return exactly what the user asked for)

Read with the script tool: the whole tab, several tabs or a gviz query in one call, in place. A snapshot of the editor
shows its menus and toolbars but no cell values — the grid is a canvas.

## How to read
- Current tab, one tab by name, several tabs, or a gviz query: run the matching script in the section below — one call,
  in place.
- Tab names: a snapshot lists them as the 'Sheet tab bar' buttons, in order; use them to fill the multi-tab script.
- One cell without a script card: move to it with the Name Box (Ctrl+J, type the reference, Enter) and snapshot — the
  formula bar (#t-formula-bar-input) shows its value.

## Recognize the editor
- The address is docs.google.com/spreadsheets/d/<ID>/edit#gid=<GID>; the gid in the hash is the open tab.
- Google Docs live on the same host: confirm the path has /spreadsheets/, not /document/.

## Traps
- gviz collapses duplicate rows (it prints "… (N duplicate lines)") and drops empty trailing columns: a count needs
  select count(A) in a tq= query.
- An empty tab or a range with no data returns no rows: that is "no data", not a failed read.
- Do not open out:csv, out:json or /export as a page to read: those start a download. A fetch of them does return text,
  but the script above is the supported path.
- Read values from the data, never from pixels.
- If the script card is declined or script is unavailable, read one cell from the formula bar (#t-formula-bar-input), or
  ask the user to run the read.`;

const WRITE = `# Google Sheets — writing cells (one job: change the cells, then prove it once)

The grid is a canvas: type into the cell editor; never 'set' the canvas itself (it is not editable).

## Plan by cost — one reply, then one check
- Put the whole write in a single reply as a list of tool calls: they run in order within that one turn, so a column,
  several columns and the read-back cost one round-trip, not one each.
- The batch keeps running while each call has a visible effect; if one changes nothing, the rest of that reply is skipped
  and reported, so re-issue only what was skipped.
- Never send one write per turn. Decide the whole write first, batch it, then observe once.

## Fill a row or a column in one action
- Move to the first cell with the Name Box: press Ctrl+J, type the reference (A1), press Enter.
- type the values as one text: a tab moves right and a newline moves down, so "h1\\th2\\th3" fills A1:C1 and "1\\n2\\n3"
  fills A1:A3, each in a single action. End with a tab or newline so the last cell commits.
- A value that must stay whole is one run with no tab: "Ngọc Hải". Separating cells with spaces keeps them in one cell,
  so do not pad a row with spaces.
- Moving the active cell does not move DOM focus, so the key guard lets tabs and newlines through. One text per row or
  column, never one type per cell.

## Write a whole block with one script (a synthetic paste)
- Select the exact target range with the Name Box first (for example A1:D4). A paste fills the selection and repeats the
  block across it, so an over-large selection duplicates the data.
- Run this script with the block as a TSV (rows on separate lines, cells separated by tabs). It dispatches a paste onto
  the cell editor, which Sheets accepts like a real paste:
\`\`\`js
(() => {
  const TSV = '1\\t2\\t3\\t4\\n5\\t6\\t7\\t8';
  const el = document.activeElement;
  const target = el && el.classList && el.classList.contains('cell-input') ? el : document.querySelector('.cell-input');
  if (!target) return { error: 'no cell editor is open: select the range with the Name Box, press F2, and run again' };
  const dt = new DataTransfer();
  dt.setData('text/plain', TSV);
  const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
  target.dispatchEvent(ev);
  return { dispatched: true, accepted: ev.defaultPrevented };
})();
\`\`\`
- A script's effect is not attributable, so read the range back with the read script; the paste is saved with the sheet.
- Use this for a block of many cells; for one row or column the single type above is fewer steps.

## Tab and Enter end the entry
- Both keys commit the cell and move the active cell: Enter down, Tab right. In type a tab is the Tab key and a newline
  is Enter, so one text fills a row ("a\\tb\\tc") or a column ("a\\nb\\nc").
- A stray tab or newline in a run splits it into the wrong cells, so place each one where the cursor should go.
- To keep several values in one cell, use no tab: write them as one value, or open the cell and press Alt+Enter for a
  line break inside it.

## Values Sheets will reinterpret
- A value that starts with @ becomes a smart chip, and a leading @ can swallow the newline and merge two rows.
- A value that starts with =, + or - becomes a formula.
- Prefix such a value with an apostrophe to force plain text: '@channel (the quote is not stored or shown).
- Dates and long numbers may be reformatted; set the column to Format → Number → Plain text first when the value must
  stay exactly as typed.

## Select with the Name Box
- press Ctrl+J, type the cell or range (A1, A1:D4), press Enter — one jump, in place. (Or set the input #t-name-box with
  the reference and submit: true.)
- Step next door with Enter (down) or Tab (right). Inside a selected range, Tab and Enter move within it.
- Keep the editor open while you write; leaving it mid-edit can drop the edit.

## Bulk and edit
- One value over a range: put it in the first cell, select the range with the Name Box, then Ctrl+D (down), Ctrl+R
  (right), or Ctrl+Enter to fill every selected cell.
- Edit an existing cell: move to it, press F2 (or Enter), Ctrl+A to select its contents, type the replacement, Enter.
- Format a header row: select it (Ctrl+Space for a column, Shift+Space for a row) and press Ctrl+B to bold it.

## Done evidence — read back once
- Prove the write once, after the last commit, with the read script in this skill or a snapshot of the formula bar
  (#t-formula-bar-input); a whole range comes back in that one call.
- Do not read after every cell, and do not leave the editor to check: network and console are not needed to confirm a
  save.
- If the read differs, fix only the differing cells — never repeat the whole write.
- Ctrl+Z may do nothing after a mouse action: if unsure, undo from the toolbar and read back once more.`;

const ADVANCED = `# Google Sheets — pivot tables, slicers and conditional formatting (one job: build one native object)

Native objects are created through the UI; for unattended work, prefer a formula or Apps Script. Select the source
range before you open the dialog.

## Pivot table — Insert, then Pivot table (mnemonic p)
- It is not under Data (that holds group-by and filter views). Fastest: Alt+/ then type 'pivot'.
- Select the source range first; Data range is pre-filled. 'New sheet' (the default) creates 'Pivot Table 1', switches
  tab and changes gid — take a fresh snapshot, earlier refs are stale.
- The 'Pivot table editor' sidebar: the Rows/Columns/Values/Filters 'Add' menus list header names, not letters. The
  formula bar mirrors each pill ('SUM of Amount') — a readback without a screenshot.
- There is no PivotTable class in Apps Script: reproduce it with a QUERY formula (select … group by A pivot B).

## Slicer — Data, then Add a slicer (mnemonic j)
- This one is under Data. Pre-select the range. Bind it with the Column list, then choose a header; the card reads
  'Status: All'.
- 'Apply to pivot tables' is on by default: it filters every pivot and QUERY/FILTER output — the usual cause of an
  inscrutable filtered pivot.
- There is no Slicer class: reproduce it with a validated dropdown cell plus FILTER/QUERY.

## Conditional formatting — Format, then Conditional formatting (mnemonic f)
- 'Apply to range' is pre-filled. Two tabs: 'Single color' (presets take a bare value) and 'Color scale' (no formula,
  no colour picker — the automation-friendly path; defaults then Done is a valid rule).
- The 'Value or formula' box is shared and never clears: always Control+A then type (a plain set appends).
- A typed greater-than or less-than sign arrives as an HTML entity and Sheets reads it as text, so the rule stays
  '(invalid)'. Use a preset, an operator-free formula, or Apps Script (whenNumberGreaterThan).
- Readback: the rule pill (… D2:D6) or the colour-scale text 'white to #57bb8a, close to dark cyan'.

## When to stop

- Never probe on real data: use a far-off empty cell, and never delete or clear as a test.
- setConditionalFormatRules replaces every rule — confirm before it, or append to the existing list.
- Deleting a pivot's tab deletes the pivot. If a dialog or consent screen appears, hand it to the user.
- Never repeat a call that changed nothing: look again; if it still will not work, stop and say what is unverified.`;

export const GOOGLE_SHEETS_SKILLS: BuiltinSkill[] = [
  {
    name: 'google-sheets-read',
    description:
      'Read a live Google Sheets tab with the script tool in one call, no navigation: the current tab, several tabs by name, or a gviz query. The grid is a canvas, so a snapshot shows no cell values.',
    body: `${READ}${SHEETS_SCRIPT}${SHEETS_KEYS}${SHEETS_STOP}`,
    userInvocable: true,
    modelInvocable: true,
    siteScope: ['docs.google.com'],
  },
  {
    name: 'google-sheets-write',
    description:
      'Fill cells in Google Sheets and prove it once: one type per row or column (tabs and newlines), a whole block with one paste script, select with the Name Box (Ctrl+J), and escape @ and = with a leading quote.',
    body: `${WRITE}${SHEETS_SCRIPT}${SHEETS_KEYS}${SHEETS_STOP}`,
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
];
