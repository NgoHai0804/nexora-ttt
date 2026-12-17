// Fixture set X: hybrid DOM + drawn-surface control, and a point on a canvas (2D and WebGL). See spec 012.
import type { Capability } from '@src/browser-control';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { evaluate } from '../checks/helpers';
import { defineScenario, outcome } from './registry';
import type { ScenarioContext } from './registry';

const HYBRID_PAGE = `${FIXTURE_ORIGIN}/x-hybrid.html`;
const CANVAS2D_PAGE = `${FIXTURE_ORIGIN}/x-canvas2d.html`;
const WEBGL_PAGE = `${FIXTURE_ORIGIN}/x-webgl.html`;

/** The test panel's session starts with no capabilities; a scenario that needs one turns it on and restores after. */
async function withCapabilities<T>(ctx: ScenarioContext, caps: Capability[], run: () => Promise<T>): Promise<T> {
  const previous = [...ctx.session.capabilities];
  ctx.session.setCapabilities([...previous, ...caps]);
  try {
    return await run();
  } finally {
    ctx.session.setCapabilities(previous);
  }
}

/** The screen rectangle of an element, in CSS pixels, to aim a point at. */
async function rectOf(
  ctx: ScenarioContext,
  tabId: number,
  selector: string,
): Promise<{ x: number; y: number; w: number; h: number }> {
  return evaluate(
    tabId,
    undefined,
    `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`,
  ) as Promise<{ x: number; y: number; w: number; h: number }>;
}

defineScenario({
  id: 'X-1-hybrid-by-dom',
  set: 'X',
  title: 'A hybrid page: the drawing target is chosen from the DOM list',
  covers: 'the DOM list identifies both the target and the result, so no image is needed',
  async run(ctx) {
    const tabId = await ctx.open(HYBRID_PAGE);
    const snapshot = await ctx.call('snapshot');
    const ref = /\[(\w+)\] button "Ridge"/.exec(snapshot.page?.snapshot ?? '')?.[1];
    if (!ref) return outcome('a ref for the "Ridge" button', snapshot.page?.snapshot ?? '(none)', false);
    const r = await ctx.call('click', { target: { ref } });
    const selected = await evaluate<string>(tabId, undefined, 'window.selected');
    const readout = await evaluate<string>(tabId, undefined, 'document.getElementById("selected").textContent');
    return outcome(
      'ok; the readout shows Ridge; the receipt names the ref mechanism',
      `${r.ok ? 'ok' : r.error?.code}; selected ${selected}; readout ${JSON.stringify(readout)}; target ${r.receipt?.targetMechanism}`,
      r.ok && selected === 'Ridge' && readout === 'Ridge' && r.receipt?.targetMechanism === 'ref',
    );
  },
});

defineScenario({
  id: 'X-2-canvas2d-point',
  set: 'X',
  title: 'A point on a 2D canvas picks the labelled shape under it',
  covers: 'the drawn bitmap has no per-shape DOM node, so a vision session aims by the latest image',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      const tabId = await ctx.open(CANVAS2D_PAGE);
      const shot = await ctx.call('screenshot');
      if (!shot.ok) return outcome('a screenshot', `${shot.error?.code}: ${shot.error?.message}`, false);
      const board = await rectOf(ctx, tabId, '#board');
      // The "Ridge" shape is centred at (90, 60) in the canvas.
      const r = await ctx.call('click', { target: { x: board.x + 90, y: board.y + 60 } });
      const hits = await evaluate<Array<{ picked: string | null }>>(tabId, undefined, 'window.hits');
      const selected = await evaluate<string>(tabId, undefined, 'window.selected');
      return outcome(
        'ok; the board records a click that picked Ridge; receipt targetMechanism "point"',
        `${r.ok ? 'ok' : r.error?.code}; hit ${JSON.stringify(hits[0])}; selected ${selected}; target ${r.receipt?.targetMechanism}`,
        r.ok && r.receipt?.targetMechanism === 'point' && hits[0]?.picked === 'Ridge' && selected === 'Ridge',
      );
    });
  },
});

defineScenario({
  id: 'X-3-canvas2d-overlap',
  set: 'X',
  title: 'A point where two shapes overlap picks the one on top',
  covers: 'the hit test resolves overlapping drawn items to the topmost shape',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      const tabId = await ctx.open(CANVAS2D_PAGE);
      const shot = await ctx.call('screenshot');
      if (!shot.ok) return outcome('a screenshot', `${shot.error?.code}: ${shot.error?.message}`, false);
      const board = await rectOf(ctx, tabId, '#board');
      // "Over" (150,160) and "Under" (200,160) overlap; the midpoint (175,160) is inside both, on "Under" (drawn later).
      const r = await ctx.call('click', { target: { x: board.x + 175, y: board.y + 160 } });
      const hits = await evaluate<Array<{ picked: string | null }>>(tabId, undefined, 'window.hits');
      return outcome(
        'ok; the overlap resolves to Under; receipt targetMechanism "point"',
        `${r.ok ? 'ok' : r.error?.code}; hit ${JSON.stringify(hits[0])}; target ${r.receipt?.targetMechanism}`,
        r.ok && r.receipt?.targetMechanism === 'point' && hits[0]?.picked === 'Under',
      );
    });
  },
});

defineScenario({
  id: 'X-4-webgl-point',
  set: 'X',
  title: 'A point on a WebGL surface lands where the model saw it',
  covers: 'the point path is the same for a WebGL surface as for a 2D one',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      const tabId = await ctx.open(WEBGL_PAGE);
      const shot = await ctx.call('screenshot');
      if (!shot.ok) return outcome('a screenshot', `${shot.error?.code}: ${shot.error?.message}`, false);
      const board = await rectOf(ctx, tabId, '#board');
      const r = await ctx.call('click', { target: { x: board.x + 260, y: board.y + 60 } });
      const hits = await evaluate<Array<{ picked: string | null }>>(tabId, undefined, 'window.hits');
      return outcome(
        'ok; the surface records a click that picked Ridges; receipt targetMechanism "point"',
        `${r.ok ? 'ok' : r.error?.code}; hit ${JSON.stringify(hits[0])}; target ${r.receipt?.targetMechanism}`,
        r.ok && r.receipt?.targetMechanism === 'point' && hits[0]?.picked === 'Ridges',
      );
    });
  },
});

defineScenario({
  id: 'X-5-point-stale',
  set: 'X',
  title: 'A point is refused after the page changed since the image',
  covers: 'a stale image is not reused: the point is a typed error, not a guess',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      await ctx.open(CANVAS2D_PAGE);
      const shot = await ctx.call('screenshot');
      if (!shot.ok) return outcome('a screenshot', `${shot.error?.code}: ${shot.error?.message}`, false);
      // A click is an action; a second point without a fresh image is refused.
      await ctx.call('click', { target: { x: 90, y: 60 } });
      const r = await ctx.call('click', { target: { x: 260, y: 60 } });
      return outcome(
        'TARGET_CHANGED naming the missing fresh image; nothing dispatched',
        `${r.error?.code}: ${r.error?.message}`,
        r.error?.code === 'TARGET_CHANGED',
      );
    });
  },
});
