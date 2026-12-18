// A conversation's layer session as the extension makes it: the hand-over policy, the agent's own labels for the
// boundary, `human` for ask_user, no clock on write cards, 15 minutes for ask_user, and the host's write policy,
// blocked sites and tab placement passed in.
import { cleanScreenshotArgs } from '@src/browser-control';
import type { Controller, Result, Session, SessionConfig, TabsData, Target } from '@src/browser-control';
import type { LayerPort } from '@src/agent/ports';
import type { CursorMove, PageBorder } from './border';

/** The extension's labels, defused wherever page text holds them. */
export const AGENT_LABELS = ['[Nexora note', 'browser-state', 'agent-notes', 'custom-instructions', 'skill'];

/** ask_user waits 15 minutes in agent sessions: a person may be in another window. */
export const ASK_TIMEOUT_MS = 15 * 60_000;

/** The tools whose target the cursor travels to before the layer acts. */
const POINTER_TOOLS = new Set(['click', 'hover', 'press', 'upload']);

/** How long a target may take to resolve before an action goes ahead without its cursor: a slow target is not worth it. */
const PRE_MOVE_BUDGET_MS = 250;

export function createAgentSession(controller: Controller, config: SessionConfig = {}): Session {
  return controller.createSession({
    // Page script is offered (its card follows the write policy); arbitrary CDP (`devtools`) is not. `vision` is added by the run once
    // the model is known (a point target needs it); `selector` is always on for a conversation.
    capabilities: ['human', 'files', 'eval', 'selector'],
    // Files come from chat attachments only, never a path on the user's disk.
    uploadSources: ['attachments'],
    handover: true,
    confirmTimeoutMs: Infinity,
    askTimeoutMs: ASK_TIMEOUT_MS,
    boundary: { labels: AGENT_LABELS },
    ...config,
  });
}

/**
 * The tab a call names, found as the session finds it: a ref names its own tab, then `tabId`, then the session's active
 * tab. A screenshot captures it; the agent's cursor is drawn on it. Null for a ref the session does not know: the call
 * fails, and nothing needs hiding or drawing.
 */
export function screenshotTab(session: Session, args: Record<string, unknown>): number | null {
  if (typeof args.ref === 'string') return session.controller.registry.get(args.ref)?.tabId ?? null;
  if (typeof args.tabId === 'number') return args.tabId;
  return session.activeTabId;
}

/** The point a pointer action reported acting at, in top-level viewport CSS pixels: click and hover report one. */
function actedAt(result: Result): { x: number; y: number } | undefined {
  const point = (result.data as { point?: { x?: unknown; y?: unknown } } | undefined)?.point;
  const x = point?.x;
  const y = point?.y;
  return typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined;
}

/**
 * Starts the agent's cursor on its way to where a pointer action is about to act. Read-only: it resolves and checks the
 * target before the action revalidates it. Only clicks wait for travel and a short pause.
 */
async function cursorAhead(
  session: Session,
  border: Pick<PageBorder, 'cursor'>,
  args: Record<string, unknown>,
  click: boolean,
): Promise<void> {
  const target = args.target as Target | undefined;
  if (!target || typeof target !== 'object') return;
  const tabId = screenshotTab(session, 'ref' in target ? { ref: target.ref } : args);
  if (tabId === null) return;
  const seen = await session
    .inspectTarget(target, { pointer: true, budgetMs: PRE_MOVE_BUDGET_MS, tabId })
    .catch(() => null);
  if (!seen?.ok) return;
  const move = border.cursor(tabId, {
    x: seen.point.x,
    y: seen.point.y,
    ...(click && { pauseBeforeClick: true, bounds: seen.bounds }),
  });
  if (!click) return;
  // A dialog or a throttled tab can stall script injection. Keep the visual cue optional.
  await Promise.race([move, new Promise(resolve => setTimeout(resolve, 900))]);
}

/** A page dialog blocks the page: a script put into it would wait until the dialog is closed. */
function dialogOpen(session: Session, tabId: number): boolean {
  return session.hasTab(tabId) && session.controller.tabState(tabId).pending.some(m => m.kind === 'dialog');
}

/**
 * The host's cue for a pointer press (SessionConfig.beforePress): the extension's cursor goes to the point the layer is
 * about to press, and a click ripples there at the press itself, not after its receipt. Started and not waited for.
 */
export function borderCue(border?: Pick<PageBorder, 'cursor'>): SessionConfig['beforePress'] {
  if (!border) return undefined;
  return ({ tabId, x, y }) => void border.cursor(tabId, { x, y, click: true } satisfies CursorMove);
}

/**
 * The cue for a tab switch: when the agent opens or selects a tab, the cursor clicks at the centre of the newly shown
 * page, as if the tab had been clicked there. Nothing is drawn when the active tab does not change.
 */
async function tabsCue(
  session: Session,
  border: Pick<PageBorder, 'cursor'>,
  args: Record<string, unknown>,
  run: () => Promise<Result>,
): Promise<Result> {
  const before = session.activeTabId;
  const result = await run();
  const data = result.data as TabsData | undefined;
  const selected = typeof args.tabId === 'number' ? args.tabId : null;
  const target =
    args.action === 'open'
      ? (data?.activeTabId ?? null)
      : args.action === 'select'
        ? (selected ?? data?.activeTabId ?? null)
        : null;
  if (target !== null && target !== before) void border.cursor(target, { click: true } satisfies CursorMove);
  return result;
}

/**
 * The loop's view of a session (src/agent/ports.ts). A screenshot fades the page border out first, a pointer action
 * travels the agent's cursor to its target before the layer acts, and the cursor follows an action whose target the
 * press cue did not cover (a field focused for typing).
 */
export function layerPort(
  session: Session,
  border?: Pick<PageBorder, 'around' | 'cursor' | 'flash'> & Partial<Pick<PageBorder, 'acting'>>,
  onAct?: (tabId: number) => void,
): LayerPort {
  return {
    call: async (tool, args, signal) => {
      const run = () => session.call(tool, args, { signal });
      // The tab this call works on: the border moves to it and, when auto-switch is on, so does the view.
      const targetTab = screenshotTab(session, tool === 'screenshot' ? cleanScreenshotArgs(args).args : args);
      const actingTab = targetTab ?? session.activeTabId;
      if (actingTab !== null) {
        // flash activates the tab itself. Starting both in parallel can drop the first scan on a new tab.
        if (border && targetTab !== null && (tool === 'read' || tool === 'snapshot' || tool === 'find')) {
          void border.flash(actingTab, 'scan').catch(() => undefined);
        } else {
          void border?.acting?.(actingTab).catch(() => undefined);
        }
        onAct?.(actingTab);
      }
      if (tool === 'screenshot' && border) {
        const tabId = targetTab;
        if (tabId !== null && !dialogOpen(session, tabId)) {
          const result = await border.around(tabId, run);
          if (result.ok) void border.flash(tabId, 'screenshot');
          return result;
        }
      }
      if (border && tool === 'tabs') return tabsCue(session, border, args, run);
      if (border && (tool === 'scroll' || tool === 'navigate')) {
        const tabId = screenshotTab(session, args);
        const result = await run();
        if (tabId !== null) void border.flash(tabId);
        return result;
      }
      if (border && POINTER_TOOLS.has(tool)) await cursorAhead(session, border, args, tool === 'click');
      const result = await run();
      if (border) {
        const point = actedAt(result);
        const tabId = screenshotTab(session, args);
        if (point && tabId !== null) void border.cursor(tabId, { x: point.x, y: point.y } satisfies CursorMove);
      }
      return result;
    },
    async tabs() {
      const result = await session.call('tabs', { action: 'list' });
      return (result.data as TabsData | undefined) ?? { tabs: [], activeTabId: session.activeTabId };
    },
    tabInfo(tabId) {
      if (!session.hasTab(tabId)) return null;
      const state = session.controller.tabState(tabId);
      return { rev: state.rev, pending: [...state.pending] };
    },
    wrap: (text, source) => session.wrap(text, source),
  };
}
