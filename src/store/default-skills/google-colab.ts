import type { BuiltinSkill } from './types';

// Google Colab script cookbook.
// Snippets are reusable building blocks for Agent-generated scripts.
// Keep the skill compact enough to fit within RESULT_CAP (8000).
const COLAB = `# Google Colab — Script Cookbook

## Purpose

This skill is a collection of reusable JavaScript snippets and helpers for operating Google Colab notebooks through the live DOM and Monaco editor.

It is NOT a fixed workflow, a step-by-step procedure, or a collection of scripts that must be executed independently.

The Agent should:
- Understand the available helpers and snippets.
- Select only the snippets relevant to the user's request.
- Compose them into one larger executable script.
- Reuse helpers and variables instead of duplicating code.
- Add validation, error handling, and verification where appropriate.
- Minimize script calls and tool round trips.
- Adapt the composition to the actual task instead of following a predetermined sequence.

## Execution environment

Work in \`script\`, in \`world: "main"\` so it can access the notebook DOM and Monaco editor.

Read and write cell source through the Monaco model belonging to the cell.
The hidden \`textarea.inputarea\` may contain only part of the source (it truncates long cells), so never rely on it to read or verify source.
Use the Monaco model, or as a DOM fallback join \`.view-line\` innerText (normalize NBSP \`\\u00a0\` to spaces).

For typing, focus the cell (\`focusCell(c)\`, which clicks \`.view-lines\` and focuses Monaco) and type into the focused element without a ref.
Do not target \`textarea.inputarea\` with a selector/ref: it is hidden and returns NOT_VISIBLE.
Prefer editing through the Monaco model for scripted changes.

A cell's key is its DOM id, data-title, or an explicitly resolved index.
The aria-label ("Cell N") and visual position can become stale after a move or delete.

## Script composition rules

All snippets below are building blocks, not standalone workflows.

When generating a script:

1. Identify the operations needed for the user's request.
2. Select and combine the relevant snippets.
3. Include the shared helpers only once at the beginning.
4. Resolve each target cell once when safe; re-resolve after structural changes.
5. Reuse existing variables and helper functions.
6. Keep intermediate results in variables when later steps need them.
7. Add guards for missing cells, editors, models, or controls.
8. Verify mutations by reading the live notebook state.
9. Return one useful structured result instead of logging intermediate steps.
10. Execute the combined script in one tool call whenever possible.

Do not blindly concatenate snippets.

Adapt their code to avoid:
- Duplicate DOM queries
- Repeated cell lookups
- Duplicate helper declarations
- Repeated reads of unchanged source
- Redundant snapshots
- Unnecessary tool calls
- Conflicting keyboard focus
- Stale cell references after structural mutations

The Agent may reorder or merge snippets as needed, provided the required operations and verification are preserved.

A script may perform multiple operations on multiple cells.
Do not assume one script is limited to one cell or one operation.

For operations with side effects, verify the outcome before repeating them.
Never blindly retry an action that may already have succeeded.

## Helpers — include once in composed scripts

\`\`\`js
const A = () => [...document.querySelectorAll('.notebook-cell, .cell[data-title]')];

const K = (c, i) =>
  c.id || c.getAttribute('data-title') || '#' + (i + 1);

const find = k => {
  const a = A(), w = String(k);
  let i = a.findIndex(c => c.id === w);
  if (i < 0) i = a.findIndex(c => c.getAttribute('data-title') === w);
  if (i < 0 && /^#\\d+$/.test(w)) i = Number(w.slice(1)) - 1;
  if (i < 0 && /^\\d+$/.test(w)) i = Number(w) - 1;
  return [a[i] || null, a, i];
};

const ed = c => window.monaco?.editor?.getEditors?.().find(e => {
  const n = e.getDomNode();
  return n && c?.contains(n) && e.getModel();
}) || null;

const S = c => {
  const e = ed(c);
  if (e) return e.getModel().getValue();
  const lines = c?.querySelectorAll('.view-line');
  if (lines?.length) {
    return [...lines]
      .map(l => (l.innerText || '').replace(/\\u00a0/g, ' '))
      .join('\\n');
  }
  const m = c?.querySelector('.markdown');
  if (m) return m.innerText;
  const t = c?.querySelector('textarea.inputarea');
  return t ? t.value : null;
};

const X = (c, q) =>
  c?.querySelector('colab-run-button')?.shadowRoot?.querySelector(q) || null;

const O = c => {
  const b = c?.querySelector('.output .output-content') ||
            c?.querySelector('.output');
  return b && !b.hidden ? b.innerText : null;
};

const clickIn = (host, sel) => {
  const t = host?.shadowRoot?.querySelector(sel);
  if (t) { t.click(); return true; }
  if (host) { host.click(); return true; }
  return false;
};

const addCell = (kind = 'code') => {
  const h = document.querySelector(
    kind === 'text' ? '#toolbar-add-text' : '#toolbar-add-code'
  );
  const b = h?.shadowRoot?.querySelector('#button');
  if (b) { b.click(); return true; }
  return false;
};

const insertCode = () => addCell('code');
const insertText = () => addCell('text');

const same = (a, b) =>
  String(a ?? '').replace(/\\r\\n/g, '\\n').replace(/\\u00a0/g, ' ')
  === String(b ?? '').replace(/\\r\\n/g, '\\n').replace(/\\u00a0/g, ' ');

const focusCell = c => {
  if (!c) return false;
  c.scrollIntoView({ block: 'center' });
  const e = ed(c);
  const v = c.querySelector('.view-lines');
  if (v) v.click();
  if (e) { e.focus(); return true; }
  return !!v;
};

const hit = (k, ctrl = false) => {
  const t = document.activeElement || document.body;
  const n = k.length === 1 ? k.toUpperCase().charCodeAt(0) : 13;
  t.dispatchEvent(new KeyboardEvent('keydown', {
    key: k,
    code: k.length === 1 ? 'Key' + k.toUpperCase() : k,
    keyCode: n,
    which: n,
    ctrlKey: !!ctrl,
    bubbles: true,
    cancelable: true
  }));
  return true;
};

const rt = () => {
  const b = document.querySelector('colab-connect-button');
  const i = b?.shadowRoot?.querySelector('#connect') ||
            document.querySelector('#connect');
  const label = (i?.textContent || '').replace(/\\s+/g, ' ').trim();
  if (label && !/^done$/i.test(label)) return label;
  const m = (document.body?.innerText || '').match(/RAM[^\\n]{0,80}/i);
  return m ? m[0].replace(/\\s+/g, ' ').trim() : (label || null);
};

const snap = () => ({
  runtime: rt(),
  total: A().length,
  cells: A().map((c, i) => ({
    key: K(c, i),
    n: i + 1,
    kind: c.classList.contains('text') ? 'text' : 'code',
    exec: X(c, '.execution-count')?.textContent?.replace(/\\s+/g, '') ?? null,
    running: !!X(c, '.cell-execution.running'),
    hasOutput: !!O(c),
    source: (S(c) || '').replace(/\\s+/g, ' ').slice(0, 80),
    output: (O(c) || '').replace(/\\s+/g, ' ').slice(0, 120)
  }))
});
\`\`\`

## 0) Focus — select a cell

Building block: resolve a cell and focus its editor.

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };
  return { key: K(c, A().indexOf(c)), focused: focusCell(c) };
})()
\`\`\`

Use \`focusCell(c)\` inside larger scripts whenever a keyboard action or editor interaction needs focus.

## 1) Snapshot — inspect notebook cells

Building block: collect a compact overview of notebook state.

Includes:
- Cell key and current index
- Cell type
- Execution count
- Running status
- Output presence
- Short source and output preview
- Runtime status

\`\`\`js
(() => {
  const s = snap();
  return {
    runtime: s.runtime,
    total: s.total,
    cells: s.cells.slice(0, 12),
    nextPage: s.total > 12 ? 13 : null
  };
})()
\`\`\`

Use pagination when the notebook is large.
A read immediately after an action may lag; read again if verification requires it.

## 2) Detail — inspect one cell

Building block: retrieve a cell's complete source and output.

\`\`\`js
(() => {
  const [c, a, i] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };
  const e = ed(c);
  return {
    key: K(c, i),
    kind: c.classList.contains('text') ? 'text' : 'code',
    exec: X(c, '.execution-count')?.textContent ?? null,
    source: S(c),
    sourceComplete: !!e || !!c.querySelector('.view-line'),
    output: O(c),
    outputs: c.querySelectorAll('.output').length
  };
})()
\`\`\`

When source completeness matters, use Monaco model availability or rendered \`.view-line\` elements as the verification condition.
A textarea fallback is not guaranteed to contain the complete source and will truncate long cells.

## 3) Edit — replace cell source

Building block: set the full source directly through Monaco.

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  const e = ed(c);
  if (!e?.getModel()) return { error: 'Monaco model unavailable' };

  const next = 'print(1)\\nprint(2)';
  e.getModel().setValue(next);

  const actual = S(c);
  return {
    key: c.id,
    verified: same(actual, next),
    source: actual
  };
})()
\`\`\`

For partial edits, derive the new full source from the original \`S(c)\` and modify only the requested portion.

In a composed script:
- Read source once if possible.
- Construct the new source.
- Write it.
- Read it back only when verification is required.
- Preserve unrelated source.

Do not use a partial textarea value to overwrite the complete source.
Never verify line by line against \`textarea.inputarea.value\`: long cells are truncated there and produce false mismatch reports (for example a bogus \`firstUnexpectedLine\`).
Verify with \`same(S(c), next)\` after the Monaco write; \`same\` normalizes CRLF and NBSP from \`.view-line\` fallback.

## 4) Insert — add a cell below

Building block: create a new code cell below the target.

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  if (!c) return { error: 'Anchor not found' };

  focusCell(c);
  hit('m', true);
  hit('b');

  return { anchor: c.id, actionSent: true };
})()
\`\`\`

Ctrl+M, B inserts a code cell below.

For a text cell, use the Add text control instead.

Preferred UI control for adding cells (each host is a shadow root whose inner button id is \`#button\`, not a \`<button>\` element):

\`\`\`js
insertCode(); // addCell('code'): #toolbar-add-code -> shadowRoot #button
insertText(); // addCell('text'): #toolbar-add-text -> shadowRoot #button
\`\`\`

The host shadow root contains \`md-text-button#button\`, not a \`<button>\` element; querying \`button\` or other selectors finds nothing and inserts no cell.

In a composed script, combine insertion with a before/after snapshot when the new cell must be identified or populated immediately.

## 5) Connect and run — execute a cell

Building block: execute the selected code cell.

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };

  const pre = {
    exec: X(c, '.execution-count')?.textContent ?? null,
    running: !!X(c, '.cell-execution.running'),
    output: O(c)
  };

  if (pre.running) return { error: 'Cell already running', pre };

  focusCell(c);
  hit('Enter', true);

  return { key: c.id, pre, actionSent: true };
})()
\`\`\`

Ctrl+Enter runs the focused cell.

For composed scripts, execution may be followed by polling or a subsequent read to verify completion.

Never rerun merely because output looks unchanged.

Do not execute a text cell as code.

## 6) Move and delete — structural cell actions

Building block: move a cell up or down, or delete it.

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };

  focusCell(c);
  hit('m', true);
  hit('k');

  return { key: c.id, actionSent: true };
})()
\`\`\`

Shortcuts:
- Ctrl+M, K: move up
- Ctrl+M, J: move down
- Ctrl+M, D: delete

Structural operations may invalidate previously resolved indexes.
Re-resolve cells after move, insert, or delete.

For deletion, confirm the target identity before performing the action.

## 7) Combine snippets into one script

This is the primary usage pattern.

Example request:
- Read a target cell.
- Modify its source.
- Run it.
- Return the resulting source and output.

The Agent should compose the necessary helpers and operations into a single script instead of calling each snippet separately.

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };

  const e = ed(c);
  if (!e?.getModel()) return { error: 'Monaco unavailable' };

  const before = S(c);
  const next = before.replace('print(1)', 'print(2)');

  if (next === before) return { error: 'Requested pattern not found' };

  e.getModel().setValue(next);

  const written = S(c);
  if (!same(written, next))
    return { error: 'Source verification failed', written };

  focusCell(c);
  hit('Enter', true);

  return {
    key: c.id,
    before,
    source: S(c),
    actionSent: true,
    output: O(c)
  };
})()
\`\`\`

This example illustrates composition, not a mandatory execution sequence.

For a different request, use only the required snippets and arrange them appropriately.

## 8) UI fallbacks

If synthetic shortcuts are ignored, use the corresponding visible control instead of blindly repeating the action.

\`\`\`js
insertCode();
insertText();

clickIn(
  c.querySelector('colab-cell-toolbar'),
  '[command="move-cell-up"]'
);

clickIn(
  c.querySelector('colab-cell-toolbar'),
  '[command="move-cell-down"]'
);

clickIn(
  c.querySelector('colab-cell-toolbar'),
  '[command="delete-cell-or-selection"]'
);

(X(c, '#run-button') || c.querySelector('.run'))?.click();
\`\`\`

The cell and run controls may live in shadow roots.
For the add-code and add-text hosts, query \`shadowRoot.querySelector('#button')\`; there is no \`<button>\` element inside the shadow root.

The helpers access those roots directly.
A ref or CSS selector cannot cross a shadow root without explicitly accessing it.

The fixture \`x-colab.html\` has no Monaco, shadow controls, or Colab shortcuts:
- S and O can still work.
- Run may use \`.run\`.
- Monaco-based editing is unavailable.

## 9) Composition and verification notes

- Include helpers only once in a generated script.
- Avoid duplicate lookups when the cell identity is still valid.
- Re-resolve after structural mutations.
- Verify only the results relevant to the requested task.
- Verify edits with \`same(S(c), expected)\`, never against a truncated textarea value.
- Combine operations into one call whenever safe.
- Do not blindly combine destructive actions.
- Do not rerun an action that may already have succeeded.
- If two cells are indistinguishable, ask which one before editing.
- Hand sign-in, access grants and payment steps to the user.
- Respect a declined action.
- Never claim success if the result is unverified.
- If a call changed nothing, inspect the current state before trying another method.
- Stop when the action cannot be performed reliably.
`;

export const GOOGLE_COLAB_SKILLS: BuiltinSkill[] = [
  {
    name: 'google-colab',
    description:
      'A composable JavaScript script cookbook for inspecting and operating Google Colab notebook cells through the DOM, Monaco models, and shadow controls. Provides reusable helpers and snippets for focus, snapshot, detail, edit, insert, run, move, delete, and UI fallbacks. The Agent should synthesize the required snippets into one larger executable script, reuse helpers, minimize tool calls, and verify relevant results rather than execute snippets as separate fixed workflows.',
    body: COLAB,
    userInvocable: true,
    modelInvocable: true,
    siteScope: ['colab.research.google.com'],
  },
];
