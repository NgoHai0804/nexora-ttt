// Fixture set W: target by selector and by point (vision). See specs/008-selector-point-targets.
import type { Capability } from '@src/browser-control';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { evaluate } from '../checks/helpers';
import { defineScenario, outcome } from './registry';
import type { ScenarioContext } from './registry';

const SELECTOR_PAGE = `${FIXTURE_ORIGIN}/w-selector.html`;
const CANVAS_PAGE = `${FIXTURE_ORIGIN}/w-canvas.html`;
const HIDPI_PAGE = `${FIXTURE_ORIGIN}/w-hidpi.html`;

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

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectOf(tabId: number, id: string): Promise<Rect> {
  return evaluate<Rect>(
    tabId,
    undefined,
    `(() => { const r = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`,
  );
}

defineScenario({
  id: 'W-1-selector-unique',
  set: 'W',
  title: 'A selector that matches exactly one node',
  covers: 'the click goes to that node; the receipt names the selector mechanism',
  async run(ctx) {
    return withCapabilities(ctx, ['selector'], async () => {
      const tabId = await ctx.open(SELECTOR_PAGE);
      const r = await ctx.call('click', { target: { selector: '#save-draft' } });
      const clicks = await evaluate<string[]>(tabId, undefined, 'window.clicks');
      return outcome(
        'ok; clicks ["save-draft"]; receipt targetMechanism "selector"',
        `${r.ok ? 'ok' : r.error?.code}; clicks ${JSON.stringify(clicks)}; target ${r.receipt?.targetMechanism}`,
        r.ok && clicks.join(',') === 'save-draft' && r.receipt?.targetMechanism === 'selector',
      );
    });
  },
});

defineScenario({
  id: 'W-2-selector-not-unique',
  set: 'W',
  title: 'A selector that matches zero or several nodes',
  covers: 'zero matches is NO_MATCH, several is AMBIGUOUS_TARGET; nothing is dispatched',
  async run(ctx) {
    return withCapabilities(ctx, ['selector'], async () => {
      const tabId = await ctx.open(SELECTOR_PAGE);
      const zero = await ctx.call('click', { target: { selector: '#does-not-exist' } });
      const many = await ctx.call('click', { target: { selector: '.dup' } });
      const clicks = await evaluate<string[]>(tabId, undefined, 'window.clicks');
      return outcome(
        'no match → NO_MATCH; two matches → AMBIGUOUS_TARGET; no click',
        `zero ${zero.error?.code}; many ${many.error?.code}; clicks ${JSON.stringify(clicks)}`,
        zero.error?.code === 'NO_MATCH' && many.error?.code === 'AMBIGUOUS_TARGET' && clicks.length === 0,
      );
    });
  },
});

defineScenario({
  id: 'W-3-point-canvas',
  set: 'W',
  title: 'A point on a canvas with no DOM node per cell',
  covers: 'a vision session clicks the point the screenshot showed and the receipt names the point mechanism',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      const tabId = await ctx.open(CANVAS_PAGE);
      const shot = await ctx.call('screenshot');
      if (!shot.ok) return outcome('a screenshot', `${shot.error?.code}: ${shot.error?.message}`, false);
      const board = await rectOf(tabId, 'board');
      const r = await ctx.call('click', { target: { x: board.x + 40, y: board.y + 40 } });
      const hits = await evaluate<Array<{ x: number; y: number }>>(tabId, undefined, 'window.hits');
      const hit = hits[0];
      return outcome(
        'ok; the canvas records a click near (40, 40); receipt targetMechanism "point"',
        `${r.ok ? 'ok' : r.error?.code}; hit ${JSON.stringify(hit)}; target ${r.receipt?.targetMechanism}`,
        r.ok &&
          r.receipt?.targetMechanism === 'point' &&
          !!hit &&
          Math.abs(hit.x - 40) <= 2 &&
          Math.abs(hit.y - 40) <= 2,
      );
    });
  },
});

defineScenario({
  id: 'W-4-point-without-shot',
  set: 'W',
  title: 'A point with no screenshot in the tab',
  covers: 'the point is refused with a typed error rather than a guessed coordinate',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      await ctx.open(CANVAS_PAGE);
      const r = await ctx.call('click', { target: { x: 40, y: 40 } });
      return outcome(
        'TARGET_CHANGED naming the missing screenshot; nothing dispatched',
        `${r.error?.code}: ${r.error?.message}`,
        r.error?.code === 'TARGET_CHANGED' && /screenshot/i.test(r.error.message),
      );
    });
  },
});

defineScenario({
  id: 'W-5-point-on-delete',
  set: 'W',
  title: 'A point over a Delete button',
  covers: 'the element under the point is classified and the delete confirmation applies as for a ref',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      const tabId = await ctx.open(CANVAS_PAGE);
      const shot = await ctx.call('screenshot');
      if (!shot.ok) return outcome('a screenshot', `${shot.error?.code}: ${shot.error?.message}`, false);
      const button = await rectOf(tabId, 'delete-row');
      const r = await ctx.call('click', {
        target: { x: button.x + button.w / 2, y: button.y + button.h / 2 },
      });
      return outcome(
        'ok under the approving responder; receipt names point and the delete category',
        `${r.ok ? 'ok' : r.error?.code}; target ${r.receipt?.targetMechanism}; sensitive ${r.receipt?.sensitive}; confirmed ${r.receipt?.confirmedByUser}`,
        r.ok &&
          r.receipt?.targetMechanism === 'point' &&
          r.receipt?.sensitive === 'delete' &&
          r.receipt?.confirmedByUser === true,
      );
    });
  },
});

defineScenario({
  id: 'W-6-point-hidpi',
  set: 'W',
  title: 'A point at device scale 2 (Retina)',
  covers: 'the image scale is applied, so the point lands where the model saw it (run set W with --scale 2)',
  async run(ctx) {
    return withCapabilities(ctx, ['vision'], async () => {
      const tabId = await ctx.open(HIDPI_PAGE);
      const shot = await ctx.call('screenshot');
      if (!shot.ok) return outcome('a screenshot', `${shot.error?.code}: ${shot.error?.message}`, false);
      const pad = await rectOf(tabId, 'pad');
      const r = await ctx.call('click', { target: { x: pad.x + 30, y: pad.y + 30 } });
      const hits = await evaluate<Array<{ x: number; y: number }>>(tabId, undefined, 'window.hits');
      const hit = hits[0];
      return outcome(
        'ok; the pad records a click near (30, 30); receipt targetMechanism "point"',
        `${r.ok ? 'ok' : r.error?.code}; hit ${JSON.stringify(hit)}; target ${r.receipt?.targetMechanism}`,
        r.ok &&
          r.receipt?.targetMechanism === 'point' &&
          !!hit &&
          Math.abs(hit.x - 30) <= 2 &&
          Math.abs(hit.y - 30) <= 2,
      );
    });
  },
});
