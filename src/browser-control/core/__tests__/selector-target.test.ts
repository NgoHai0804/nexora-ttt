import { describe, expect, it, vi } from 'vitest';
import { Controller } from '../controller';
import type { ToolContext } from '../controller';
import { assertAsShown, resolveTarget } from '../interaction/resolve';
import type { CdpPort, FrameRecord, TabAttachment, TabHost } from '../ports';
import { receiptLines } from '../text';

const mainFrame: FrameRecord = {
  frameId: 'main',
  parentFrameId: undefined,
  sessionId: undefined,
  loaderId: 'l1',
  url: 'http://site.test/',
  depth: 0,
  adFrame: false,
};

/** A CDP port that answers the selector-resolution commands; `select` decides what each selector matches. */
function fakeCdp(select: (selector: string) => number[], hidden: number[] = []) {
  const backendOf = new Map<number, number>([
    [10, 100],
    [11, 110],
    [12, 111],
    [13, 130],
  ]);
  const send = vi.fn(async (_sessionId: unknown, method: string, params?: Record<string, number | string>) => {
    switch (method) {
      case 'DOM.getDocument':
        return { root: { nodeId: 1 } };
      case 'DOM.querySelectorAll':
        return { nodeIds: select(String(params?.selector)) };
      case 'DOM.describeNode':
        return { node: { backendNodeId: backendOf.get(Number(params?.nodeId)) ?? 0 } };
      case 'Page.createIsolatedWorld':
        return { executionContextId: 1 };
      case 'Runtime.evaluate':
        return { result: { value: undefined } };
      case 'Runtime.callFunctionOn':
        return { result: { value: { tag: 'div' } } };
      case 'DOM.resolveNode':
        return { object: { objectId: `obj:${params?.backendNodeId}` } };
      case 'Runtime.releaseObject':
        return {};
      case 'Accessibility.getPartialAXTree':
        return {
          nodes: [
            hidden.includes(Number(params?.backendNodeId))
              ? {
                  backendDOMNodeId: params?.backendNodeId,
                  ignored: true,
                  ignoredReasons: [{ name: 'ariaHiddenElement' }],
                }
              : {
                  backendDOMNodeId: params?.backendNodeId,
                  ignored: false,
                  role: { value: 'generic' },
                  name: { value: '' },
                },
          ],
        };
      default:
        return {};
    }
  });
  return {
    tabId: 1,
    send: send as unknown as CdpPort['send'],
    on: vi.fn(() => () => undefined) as unknown as CdpPort['on'],
  };
}

async function context(
  select: (selector: string) => number[],
  capabilities: string[] = ['selector'],
  hidden: number[] = [],
) {
  const cdp = fakeCdp(select, hidden);
  const attachment: TabAttachment = {
    tabId: 1,
    cdp,
    topology: {
      mainFrameId: () => 'main',
      frames: async () => [mainFrame],
      onFrameEvent: () => () => undefined,
    },
    page: {} as TabAttachment['page'],
    detached: null,
    onDetach: () => () => undefined,
    close: async () => undefined,
  };
  const controller = await Controller.create({
    attacher: { attach: async () => attachment },
    tabs: {
      onRemoved: () => () => undefined,
      onNavigationTarget: () => () => undefined,
    } as unknown as TabHost,
    epochStore: { read: async () => null, write: async () => undefined },
  });
  const session = controller.createSession({ capabilities: capabilities as never });
  session.shareTab(1);
  const ctx: ToolContext = {
    controller,
    session,
    tabId: 1,
    tab: () => controller.tabState(1),
    attach: () => controller.attach(1),
  };
  return { ctx, controller };
}

describe('selector target', () => {
  it('resolves a unique selector to a ref whose source is selector and whose selector is kept for re-checks', async () => {
    const { ctx } = await context(() => [10]);
    const resolved = await resolveTarget(ctx, { selector: '#one' });
    expect(resolved.via).toBe('selector');
    expect(resolved.record.source).toBe('selector');
    expect(resolved.record.selector).toBe('#one');
    await expect(assertAsShown(ctx, resolved, { context: false })).resolves.toBeUndefined();
  });

  it('refuses a selector that matches nothing', async () => {
    const { ctx } = await context(() => []);
    await expect(resolveTarget(ctx, { selector: '#none' })).rejects.toMatchObject({ code: 'NO_MATCH' });
  });

  it('refuses a selector that matches several nodes', async () => {
    const { ctx } = await context(() => [11, 12]);
    await expect(resolveTarget(ctx, { selector: '.dup' })).rejects.toMatchObject({ code: 'AMBIGUOUS_TARGET' });
  });

  it('is TARGET_CHANGED when the selector now matches a different node', async () => {
    let matches = [10];
    const { ctx } = await context(() => matches);
    const resolved = await resolveTarget(ctx, { selector: '#row' });
    matches = [13];
    await expect(assertAsShown(ctx, resolved, { context: false })).rejects.toMatchObject({ code: 'TARGET_CHANGED' });
  });

  it('needs the selector capability', async () => {
    const { ctx } = await context(() => [10], []);
    await expect(resolveTarget(ctx, { selector: '#one' })).rejects.toMatchObject({ code: 'CAPABILITY_DISABLED' });
  });

  it('allows a selector whose node has no accessibility identity (aria-hidden)', async () => {
    const { ctx } = await context(() => [10], ['selector'], [100]);
    const resolved = await resolveTarget(ctx, { selector: '#hidden' });
    // Strict revalidation (the moment input reaches the element) must not read a hidden identity as a change here.
    await expect(assertAsShown(ctx, resolved, { context: false })).resolves.toBeUndefined();
  });
});

describe('target mechanism in the receipt', () => {
  const base = {
    action: 'click',
    target: 'x',
    mechanism: 'pointer' as const,
    dispatched: true as const,
    effect: { verdict: 'none' as const, signals: [] },
  };

  it('names selector and point', () => {
    expect(receiptLines({ ...base, targetMechanism: 'selector' })[0]).toContain('target: selector');
    expect(receiptLines({ ...base, targetMechanism: 'point' })[0]).toContain('target: point');
  });

  it('names ref and semantic', () => {
    expect(receiptLines({ ...base, targetMechanism: 'ref' })[0]).toContain('target: ref');
    expect(receiptLines({ ...base, targetMechanism: 'semantic' })[0]).toContain('target: semantic');
  });

  it('prints a new tab’s address and title', () => {
    const lines = receiptLines({ ...base, newTab: { tabId: 3, url: 'https://example.test/a', title: 'A page' } });
    expect(lines.join('\n')).toContain('new tab: 3 «https://example.test/a» · «A page»');
  });
});
