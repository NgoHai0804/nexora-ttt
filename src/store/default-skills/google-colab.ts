import type { BuiltinSkill } from './types';

// Google Colab script cookbook.
// Snippets are reusable building blocks for Agent-generated scripts.
const COLAB = `# Google Colab — Script Cookbook

## Purpose

This is a collection of reusable JavaScript helpers and snippets for operating a Google Colab notebook through the live DOM and Monaco. It is not a fixed workflow: select only the snippets the request needs, compose them into one script, reuse helpers, add guards and verification, and adapt to the observed editor state.

## Execution environment

- Work in \`script\` with \`world: "main"\` to access the notebook DOM and Monaco.
- Read and write source through the cell's Monaco model. The hidden \`textarea.inputarea\` may hold only part of a long cell, so never rely on it to read or verify source.
- Fallback read: join \`.view-line\` innerText, normalizing NBSP \`\\u00a0\` to spaces.
- For typing, call \`focusCell(c)\` (clicks \`.view-lines\` and focuses Monaco), then type into the focused element without a ref. Never target \`textarea.inputarea\` with a selector/ref; it is hidden (\`NOT_VISIBLE\`).
- A cell key is its DOM id, \`data-title\`, or an explicitly resolved index. The aria-label ("Cell N") and visual position can go stale after a move or delete.

## Composition rules

- Include the shared helpers once at the start; do not duplicate declarations or DOM queries.
- Resolve each cell once when safe; re-resolve after insert, move, or delete.
- Keep intermediate values in variables; do not re-read unchanged source.
- Guard missing cells, editors, models, controls, and already-running cells.
- Verify mutations by reading the live state. Verify edits with \`same(S(c), expected)\`, never against the truncated textarea.
- One script may operate on several cells. Combine operations into one call when safe; never combine destructive actions blindly.
- For side effects, inspect before repeating. Never retry an action that may already have succeeded.
- Return one compact structured result; do not log intermediate steps or return whole DOM trees.

## Helpers — include once

\`\`\`js
const A = () => [...document.querySelectorAll('.notebook-cell, .cell[data-title]')];
const K = (c, i) => c.id || c.getAttribute('data-title') || '#' + (i + 1);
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
    return [...lines].map(l => (l.innerText || '').replace(/\\u00a0/g, ' ')).join('\\n');
  }
  const m = c?.querySelector('.markdown');
  if (m) return m.innerText;
  const t = c?.querySelector('textarea.inputarea');
  return t ? t.value : null;
};
const X = (c, q) => c?.querySelector('colab-run-button')?.shadowRoot?.querySelector(q) || null;
const O = c => {
  const b = c?.querySelector('.output .output-content') || c?.querySelector('.output');
  return b && !b.hidden ? b.innerText : null;
};
const clickIn = (host, sel) => {
  const t = host?.shadowRoot?.querySelector(sel);
  if (t) { t.click(); return true; }
  if (host) { host.click(); return true; }
  return false;
};
const addCell = (kind = 'code') => {
  const h = document.querySelector(kind === 'text' ? '#toolbar-add-text' : '#toolbar-add-code');
  const b = h?.shadowRoot?.querySelector('#button');
  if (b) { b.click(); return true; }
  return false;
};
const insertCode = () => addCell('code');
const insertText = () => addCell('text');
const same = (a, b) =>
  String(a ?? '').replace(/\\r\\n/g, '\\n').replace(/\\u00a0/g, ' ') ===
  String(b ?? '').replace(/\\r\\n/g, '\\n').replace(/\\u00a0/g, ' ');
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
    key: k, code: k.length === 1 ? 'Key' + k.toUpperCase() : k, keyCode: n, which: n,
    ctrlKey: !!ctrl, bubbles: true, cancelable: true
  }));
  return true;
};
const rt = () => {
  const b = document.querySelector('colab-connect-button');
  const i = b?.shadowRoot?.querySelector('#connect') || document.querySelector('#connect');
  const label = (i?.textContent || '').replace(/\\s+/g, ' ').trim();
  if (label && !/^done$/i.test(label)) return label;
  const m = (document.body?.innerText || '').match(/RAM[^\\n]{0,80}/i);
  return m ? m[0].replace(/\\s+/g, ' ').trim() : (label || null);
};
const snap = () => ({
  runtime: rt(),
  total: A().length,
  cells: A().map((c, i) => ({
    key: K(c, i), n: i + 1, kind: c.classList.contains('text') ? 'text' : 'code',
    exec: X(c, '.execution-count')?.textContent?.replace(/\\s+/g, '') ?? null,
    running: !!X(c, '.cell-execution.running'), hasOutput: !!O(c),
    source: (S(c) || '').replace(/\\s+/g, ' ').slice(0, 80),
    output: (O(c) || '').replace(/\\s+/g, ' ').slice(0, 120)
  }))
});
\`\`\`

## Patterns

### Focus a cell

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };
  return { key: K(c, A().indexOf(c)), focused: focusCell(c) };
})()
\`\`\`

Call \`focusCell(c)\` whenever a keyboard action or editor interaction needs focus.

### Snapshot — notebook overview

\`\`\`js
(() => {
  const s = snap();
  return { runtime: s.runtime, total: s.total, cells: s.cells.slice(0, 12), nextPage: s.total > 12 ? 13 : null };
})()
\`\`\`

Each cell reports key, index, kind, execution count, running state, output presence, and short source/output previews. Paginate for large notebooks. A read right after an action may lag; read again when verifying.

### Detail — inspect one cell

\`\`\`js
(() => {
  const [c, a, i] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };
  const e = ed(c);
  return {
    key: K(c, i), kind: c.classList.contains('text') ? 'text' : 'code',
    exec: X(c, '.execution-count')?.textContent ?? null,
    source: S(c), sourceComplete: !!e || !!c.querySelector('.view-line'),
    output: O(c), outputs: c.querySelectorAll('.output').length
  };
})()
\`\`\`

Source is complete only when a Monaco model or rendered \`.view-line\` elements exist; the textarea fallback can truncate long cells.

### Edit — replace cell source

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  const e = ed(c);
  if (!e?.getModel()) return { error: 'Monaco model unavailable' };
  const next = 'print(1)\\nprint(2)';
  e.getModel().setValue(next);
  const actual = S(c);
  return { key: c.id, verified: same(actual, next), source: actual };
})()
\`\`\`

For partial edits, derive the full new source from \`S(c)\` and change only the requested portion; preserve unrelated source. Read once, construct, write, then verify only when needed. Never use a partial textarea value to overwrite the source or verify line by line against \`textarea.inputarea.value\` (long cells truncate and produce false mismatches). Use \`same(S(c), next)\`, which normalizes CRLF and NBSP.

### Insert — add a cell below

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

Ctrl+M, B inserts a code cell below. For a text cell, use \`insertText()\` instead.

Preferred UI controls: \`insertCode()\` / \`insertText()\` click \`#button\` inside the open shadow root of \`#toolbar-add-code\` / \`#toolbar-add-text\`. The host contains \`md-text-button#button\`, not a \`<button>\` element, so querying \`button\` inserts nothing. In composed scripts, snapshot before/after when the new cell must be identified or populated immediately.

### Connect and run

\`\`\`js
(() => {
  const [c] = find('cell-abc');
  if (!c) return { error: 'Cell not found' };
  const pre = {
    exec: X(c, '.execution-count')?.textContent ?? null,
    running: !!X(c, '.cell-execution.running'), output: O(c)
  };
  if (pre.running) return { error: 'Cell already running', pre };
  focusCell(c);
  hit('Enter', true);
  return { key: c.id, pre, actionSent: true };
})()
\`\`\`

Ctrl+Enter runs the focused cell. For composed scripts, poll or read afterward to verify completion. Do not execute a text cell as code, and never rerun merely because output looks unchanged.

### Move and delete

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

Shortcuts after Ctrl+M: K moves up, J moves down, D deletes. Structural actions invalidate indexes; re-resolve cells afterward. Confirm the target identity before deleting.

### Compose one script

Example: read a cell, change one pattern, verify the write, run it, and return the state. This illustrates composition, not a mandatory sequence.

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
  if (!same(written, next)) return { error: 'Source verification failed', written };
  focusCell(c);
  hit('Enter', true);
  return { key: c.id, before, source: S(c), actionSent: true, output: O(c) };
})()
\`\`\`

### UI fallbacks

If synthetic shortcuts are ignored, use the visible control instead of repeating the shortcut. Cell and run controls may live in shadow roots; helpers access them directly because a ref or CSS selector cannot cross a shadow root without explicit access. For the add buttons, query \`shadowRoot.querySelector('#button')\`.

\`\`\`js
insertCode();
insertText();
clickIn(c.querySelector('colab-cell-toolbar'), '[command="move-cell-up"]');
clickIn(c.querySelector('colab-cell-toolbar'), '[command="move-cell-down"]');
clickIn(c.querySelector('colab-cell-toolbar'), '[command="delete-cell-or-selection"]');
(X(c, '#run-button') || c.querySelector('.run'))?.click();
\`\`\`

The fixture \`x-colab.html\` has no Monaco, shadow controls, or Colab shortcuts: \`S\` and \`O\` can still work, run may use \`.run\`, and Monaco-based editing is unavailable.

## Verification notes

- Verify only the results relevant to the request; read back live notebook state after mutations.
- If two cells are indistinguishable, ask which one before editing.
- If a call changed nothing, inspect current state before trying another method.
- Hand sign-in, access grants, and payment steps to the user; respect a declined action; never claim success when unverified.

## When to stop

Stop and report when:

- The target cell is ambiguous or its key cannot be resolved after a structural change.
- Monaco source or rendered lines cannot confirm the cell's complete source.
- The runtime or connection state is uncertain, or the cell is already running.
- A destructive action cannot be tied to a confirmed cell identity.
- The result cannot be verified against the live notebook state.
- The user declines, or the action needs sign-in, access grants, or payment.`;

export const GOOGLE_COLAB_SKILLS: BuiltinSkill[] = [
  {
    name: 'google-colab',
    description:
      'Use in-page JavaScript for Google Colab: inspect cells, read or edit source via Monaco, insert, run, move or delete cells, and verify output. Composable snippets for the agent to adapt and combine.',
    body: COLAB,
    userInvocable: true,
    modelInvocable: true,
    siteScope: ['colab.research.google.com'],
  },
];
