// Guards against loops. A nudge is a note on the tool result that caused it; a stop ends the run with one salvage call.
// Counters belong to the run and are not reset by navigation.
import type { Result } from '@src/browser-control';
import type { GuardState } from '@src/store/types';
import { EMPTY_GUARDS } from '@src/store/types';
import type { ToolKind } from './tools';

export const REPEAT_WINDOW = 6;
const SEQUENCE_WINDOW = 18;
export const REPEAT_LIMIT = 3;
export const NO_EFFECT_NUDGE = 2;
export const NO_EFFECT_STOP = 3;
export const ERROR_STOP = 5;
/** Reads of one unchanged page revision that earn a nudge to batch reads and stop re-observing. */
export const READ_REPEAT_NUDGE = 4;

export interface GuardVerdict {
  nudge?: string;
  stop?: string;
  /** Which guard stopped the run. */
  guard?: 'errors' | 'no_effect';
}

const NO_EFFECT_TOOLS = new Set(['click', 'set', 'type', 'press', 'fill_form']);

function targetKey(args: Record<string, unknown>): string | null {
  const target = args.target ?? args.submit;
  return target ? JSON.stringify(target) : null;
}

/** The signature of a call: tool, arguments (the agent's purpose left out) and what came of it. */
export function signature(
  tool: string,
  args: Record<string, unknown>,
  result: Result | undefined,
  isError: boolean,
): string {
  const rest = Object.fromEntries(Object.entries(args).filter(([k]) => k !== 'intent'));
  const outcome = result
    ? result.ok
      ? (result.receipt?.effect.verdict ?? 'ok')
      : (result.error?.code ?? 'error')
    : isError
      ? 'error'
      : 'ok';
  return `${tool} ${JSON.stringify(rest)} → ${outcome}`;
}

export class Guards {
  state: GuardState;

  constructor(state: GuardState = EMPTY_GUARDS) {
    this.state = structuredClone(state);
  }

  /** Records one call's outcome and says whether to nudge or stop. */
  record(
    tool: string,
    args: Record<string, unknown>,
    result: Result | undefined,
    isError: boolean,
    kind: ToolKind,
  ): GuardVerdict {
    const s = this.state;
    const sig = signature(tool, args, result, isError);
    s.recent = [...s.recent, sig].slice(-SEQUENCE_WINDOW);
    s.errorsInRow = isError ? s.errorsInRow + 1 : 0;
    if (s.errorsInRow >= ERROR_STOP) return { stop: `${ERROR_STOP} calls in a row failed.`, guard: 'errors' };

    const key = NO_EFFECT_TOOLS.has(tool) ? targetKey(args) : null;
    if (
      key &&
      result?.ok &&
      result.receipt?.effect.verdict === 'none' &&
      result.receipt.postcondition?.status !== 'met'
    ) {
      const count = (s.noEffect[key] ?? 0) + 1;
      s.noEffect[key] = count;
      if (count >= NO_EFFECT_STOP)
        return { stop: `${tool} on the same target had no effect ${count} times.`, guard: 'no_effect' };
      if (count >= NO_EFFECT_NUDGE) {
        const signals = result.receipt.effect.signals.join(' · ') || 'no signal';
        return {
          nudge: `${tool} on this target had no effect ${count} times (${signals}). Try another way, or ask the user.`,
        };
      }
    }
    // A page read that repeats on the same revision, whatever the read tool, is an observation the model already has:
    // independent reads belong together in one reply, and a fresh read is only needed after the page changes. Any
    // other call (an action, or a read with no page of its own) starts the count over.
    const rev = result?.page?.rev;
    if (kind === 'read' && rev !== undefined) {
      const readKey = `${result?.page?.tabId ?? ''}@${rev}`;
      s.repeatReads = readKey === s.readKey ? (s.repeatReads ?? 0) + 1 : 1;
      s.readKey = readKey;
      if (s.repeatReads === READ_REPEAT_NUDGE) {
        return {
          nudge: `you have read tab ${result?.page?.tabId ?? ''} at rev ${rev} ${s.repeatReads} times and it has not changed. A new read adds nothing: put reads together in one reply, act on what you have, or read again only after the page changes.`,
        };
      }
    } else {
      s.repeatReads = 0;
      s.readKey = null;
    }
    // A pair of distinct clicks can recur after several intervening observations.
    // Treat it as a hint only: opening the same panel again can be intentional.
    const previous = s.recent.at(-2);
    if (
      tool === 'click' &&
      result?.ok &&
      previous?.startsWith('click ') &&
      previous !== sig &&
      s.recent.some((item, i) => i < s.recent.length - 3 && item === previous && s.recent[i + 1] === sig)
    ) {
      return {
        nudge:
          'This pair of clicks repeated. Check the requested goal and clues already gathered. Identify what is missing before revisiting a view, or try a different step.',
      };
    }
    const repeats = s.recent.slice(-REPEAT_WINDOW).filter(r => r === sig).length;
    if (repeats >= REPEAT_LIMIT) {
      return {
        nudge: `you made the same call with the same outcome ${repeats} times in your last ${REPEAT_WINDOW} calls. Try something else, or ask the user.`,
      };
    }
    return {};
  }
}
