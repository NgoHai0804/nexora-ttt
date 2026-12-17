// The Google Colab skill: editing and running one notebook cell.
import type { BuiltinSkill } from './types';

const COLAB = `# Google Colab — editing and running a cell (one job: one cell, then prove it)

## Recognize the editor
- The address is colab.research.google.com/… ; the notebook is a list of cells, each a title line and a code editor.
  A cell's identity is its position and the neighbouring text, not a stable ref.

## Locate the right cell
- Find the cell by its title, or by the text just above or below it. Two cells can hold the same code — pick the one
  the user meant and say which (for example, 'the cell titled …').
- click the cell's editor area so focus is in it; confirm the active cell before typing.

## Edit
- Control+A then type, or click into the line and type. The editor shows the new text; do not run unless the task asks.

## Run (only when the task asks for it)
- Run with the cell's play button or Shift+Enter. The run starts a new execution — an old output or the click itself
  proves nothing.
- Verify the new run from that cell's own output and its execution indicator. A disconnected runtime must be reconnected
  first (a user step when it needs sign-in); never claim a result you did not see.

## Done evidence
- State the new output or the new execution state of that cell. If the run produced nothing yet, say it is unverified.

## When to stop

- If two cells are indistinguishable, ask which one before editing rather than guessing.
- If the runtime is disconnected and reconnecting is the user's step, hand it over.
- Never repeat a call that changed nothing: look again; if it still will not work, stop and say what is unverified.`;

export const GOOGLE_COLAB_SKILLS: BuiltinSkill[] = [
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
