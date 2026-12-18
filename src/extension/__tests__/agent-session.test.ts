// The agent cursor's wiring: a pointer action starts the cursor on its way to where the layer is about to act, the
// layer's press cue draws the click at the press itself, and the cursor follows an action the cue did not cover; a
// screenshot fades the border out instead.
import { describe, expect, it, vi } from 'vitest';
import type { Result, Session } from '@src/browser-control';
import { borderCue, layerPort } from '../agent-session';
import type { CursorMove, PageBorder } from '../border';

type Inspected = { ok: true; point: { x: number; y: number } } | { ok: false };

function fakeSession(
  result: Result,
  refs: Record<string, number> = {},
  activeTabId: number | null = 1,
  inspected: Inspected = { ok: true, point: { x: 0, y: 0 } },
) {
  return {
    activeTabId,
    call: async () => result,
    hasTab: () => true,
    inspectTarget: async () => inspected,
    controller: {
      registry: { get: (ref: string) => (ref in refs ? { tabId: refs[ref] } : undefined) },
      tabState: () => ({ rev: 1, pending: [] }),
    },
  } as unknown as Session;
}

function fakeBorder() {
  const moves: Array<{ tabId: number; move: CursorMove }> = [];
  const captures: number[] = [];
  const flashes: number[] = [];
  const border: Pick<PageBorder, 'around' | 'cursor' | 'flash'> = {
    around: async (tabId, run) => {
      captures.push(tabId);
      return run();
    },
    cursor: async (tabId, move) => {
      moves.push({ tabId, move });
    },
    flash: async tabId => {
      flashes.push(tabId);
    },
  };
  return { moves, captures, flashes, border };
}

function click(point: { x: number; y: number }): Result {
  return {
    ok: true,
    text: '',
    receipt: {
      action: 'click',
      target: '[e5] button "Buy"',
      mechanism: 'pointer',
      dispatched: true,
      effect: { verdict: 'changed', signals: [] },
    },
    data: { point },
  };
}

describe('the agent cursor', () => {
  it('is moved to the point a click reported, on the tab the call named', async () => {
    const { moves, border } = fakeBorder();
    await layerPort(fakeSession(click({ x: 12, y: 34 }), { e5: 7 }), border).call('click', { ref: 'e5' });
    expect(moves).toEqual([{ tabId: 7, move: { x: 12, y: 34 } }]);
  });

  it('is moved without a ripple for an action that clicked nowhere, such as a hover', async () => {
    const { moves, border } = fakeBorder();
    const hover: Result = {
      ok: true,
      text: '',
      receipt: {
        action: 'hover',
        mechanism: 'pointer',
        dispatched: true,
        effect: { verdict: 'none', signals: [] },
      },
      data: { point: { x: 4, y: 5 } },
    };
    await layerPort(fakeSession(hover, {}, 9), border).call('hover', {});
    expect(moves).toEqual([{ tabId: 9, move: { x: 4, y: 5 } }]);
  });

  it('draws the click at the press itself, on the point the layer names', async () => {
    const { moves, border } = fakeBorder();
    const cue = borderCue(border);
    cue?.({ tabId: 4, x: 7, y: 8 });
    expect(moves).toEqual([{ tabId: 4, move: { x: 7, y: 8, click: true } }]);
    expect(borderCue(undefined)).toBeUndefined();
  });

  it('is not moved for a tool that reported no point, nor for a ref the session does not know', async () => {
    const { moves, border } = fakeBorder();
    await layerPort(fakeSession({ ok: true, text: '' }), border).call('snapshot', {});
    await layerPort(fakeSession(click({ x: 1, y: 2 }), {}), border).call('click', { ref: 'e9' });
    expect(moves).toEqual([]);
  });

  it('uses the requested tab for a clip even when a stray ref points elsewhere', async () => {
    const { captures, border } = fakeBorder();
    const port = layerPort(fakeSession({ ok: true, text: '' }, { e50: 7 }, 3), border);
    await port.call('screenshot', { tabId: 9, ref: 'e50', clip: { x: 0, y: 0, width: 1200, height: 847 } });
    expect(captures).toEqual([9]);
  });

  it('is not moved for a screenshot, which fades the border out instead', async () => {
    const { moves, captures, border } = fakeBorder();
    await layerPort(fakeSession({ ok: true, text: '' }, {}, 3), border).call('screenshot', {});
    expect(captures).toEqual([3]);
    expect(moves).toEqual([]);
  });

  it('starts towards its target before the layer acts, and follows the action where the cue did not draw it', async () => {
    const { moves, border } = fakeBorder();
    const session = fakeSession(click({ x: 12, y: 34 }), { e5: 7 }, 7, { ok: true, point: { x: 40, y: 50 } });
    await layerPort(session, border).call('click', { target: { ref: 'e5' } });
    expect(moves).toEqual([
      { tabId: 7, move: { x: 40, y: 50, pauseBeforeClick: true } },
      { tabId: 7, move: { x: 12, y: 34 } },
    ]);
  });

  it('waits for the cursor to arrive and pause before dispatching a click', async () => {
    const { border } = fakeBorder();
    const session = fakeSession({ ok: true, text: '' }, { e5: 7 });
    const started = Promise.withResolvers<void>();
    const arrived = Promise.withResolvers<void>();
    border.cursor = async tabId => {
      expect(tabId).toBe(7);
      started.resolve();
      await arrived.promise;
    };
    const action = vi.spyOn(session, 'call');
    const result = layerPort(session, border).call('click', { target: { ref: 'e5' } });
    await started.promise;
    expect(action).not.toHaveBeenCalled();
    arrived.resolve();
    await result;
    expect(action).toHaveBeenCalledOnce();
  });

  it('scans on reads and searches without moving the cursor', async () => {
    const { border, moves } = fakeBorder();
    const flash = vi.spyOn(border, 'flash');
    const port = layerPort(fakeSession({ ok: true, text: '' }), border);
    for (const tool of ['read', 'find', 'snapshot'] as const) await port.call(tool, { tabId: 9 });
    expect(flash.mock.calls).toEqual([
      [9, 'scan'],
      [9, 'scan'],
      [9, 'scan'],
    ]);
    expect(moves).toEqual([]);
  });

  it('plays the shutter only after a successful capture', async () => {
    const { border } = fakeBorder();
    const flash = vi.spyOn(border, 'flash');
    await layerPort(fakeSession({ ok: false, text: '' }), border).call('screenshot', {});
    expect(flash).not.toHaveBeenCalled();
    await layerPort(fakeSession({ ok: true, text: '' }), border).call('screenshot', {});
    expect(flash).toHaveBeenCalledWith(1, 'screenshot');
  });

  it('goes ahead without a cursor for a target the layer cannot resolve', async () => {
    const { moves, border } = fakeBorder();
    const session = fakeSession(click({ x: 1, y: 2 }), {}, 5, { ok: false });
    await layerPort(session, border).call('click', { target: { ref: 'e1' } });
    expect(moves).toEqual([{ tabId: 5, move: { x: 1, y: 2 } }]);
  });

  it('clicks at the centre of the newly shown page on a tab switch', async () => {
    const { moves, border } = fakeBorder();
    await layerPort(fakeSession({ ok: true, text: '' }, {}, 1), border).call('tabs', { action: 'select', tabId: 5 });
    expect(moves).toEqual([{ tabId: 5, move: { click: true } }]);
  });

  it('does not draw a tab switch when the active tab does not change', async () => {
    const { moves, border } = fakeBorder();
    await layerPort(fakeSession({ ok: true, text: '' }, {}, 5), border).call('tabs', { action: 'select', tabId: 5 });
    expect(moves).toEqual([]);
  });

  it('flashes the border for a scroll and for a navigation', async () => {
    const { flashes, border } = fakeBorder();
    await layerPort(fakeSession({ ok: true, text: '' }, {}, 2), border).call('scroll', {});
    await layerPort(fakeSession({ ok: true, text: '' }, {}, 2), border).call('navigate', {
      url: 'https://example.com',
    });
    expect(flashes).toEqual([2, 2]);
  });
});
