import { describe, expect, it, vi } from 'vitest';
import type { AXNode } from '../perception/ax';
import type { ONode } from '../perception/outline';
import type { FrameRecord } from '../ports';
import type { ToolContext } from '../controller';
import { describeCovering } from '../interaction/actionability';

const frame: FrameRecord = {
  frameId: 'F',
  parentFrameId: undefined,
  sessionId: undefined,
  loaderId: 'L',
  url: 'https://game.test/',
  depth: 0,
  adFrame: false,
};

const ax = (nodeId: string, role: string, name: string, extra: Partial<AXNode> = {}): AXNode => ({
  nodeId,
  ignored: false,
  role: { type: 'role', value: role },
  name: { type: 'computedString', value: name },
  ...extra,
});

const node = (role: string, name: string, backendNodeId: number, children: ONode[] = [], ref?: string): ONode => ({
  kind: 'element',
  rawRole: role,
  role,
  name,
  states: [],
  actionable: !!ref,
  ...(ref ? { ref } : {}),
  backendNodeId,
  frameId: 'F',
  sessionId: undefined,
  loaderId: 'L',
  children,
});

describe('the covering overlay stack', () => {
  const top = node('region', 'Phiếu hẹn bỏ túi', 20, [
    node('button', 'Xác nhận', 21, [], 'e2'),
    node('button', 'Cất lại', 22, [], 'e3'),
  ]);
  const outer = node('region', 'Bảng thông báo', 10, [top]);
  const cdp = {
    send: vi.fn(async (_sessionId: unknown, method: string) => {
      if (method === 'Accessibility.getPartialAXTree')
        return {
          nodes: [
            ax('n', 'generic', '', { backendDOMNodeId: 30, parentId: 'a' }),
            ax('a', 'region', 'Phiếu hẹn bỏ túi', { backendDOMNodeId: 20, parentId: 'b' }),
            ax('b', 'region', 'Bảng thông báo', { backendDOMNodeId: 10, parentId: 'r' }),
            ax('r', 'RootWebArea', '', { backendDOMNodeId: 1 }),
          ],
        };
      return {};
    }),
  };
  const probe = {
    resolve: vi.fn(async () => 'obj'),
    call: vi.fn(async () => 'div#drawer'),
    release: vi.fn(async () => undefined),
  };
  const ctx = {
    attach: async () => ({ cdp }),
    tab: () => ({ tabId: 1, probe, last: { observation: { tree: [outer] } } }),
    controller: { registry: { findLive: () => undefined } },
  } as unknown as ToolContext;

  it('names the stack top first and lists the top layer’s controls, dismiss-like first', async () => {
    const detail = await describeCovering(ctx, frame, 30);
    expect(detail.covering).toBe('region «Phiếu hẹn bỏ túi» («div#drawer»)');
    expect(detail.hint?.stack).toEqual(['region «Phiếu hẹn bỏ túi»', 'region «Bảng thông báo»']);
    expect(detail.hint?.controls).toEqual([
      { ref: 'e3', label: 'button «Cất lại»' },
      { ref: 'e2', label: 'button «Xác nhận»' },
    ]);
  });

  it('treats a prefixed dismiss label as dismiss-like and lists controls of an overlay with no dialog role', async () => {
    const overlay = node('generic', '', 40, [
      node('button', 'Phóng to', 41, [], 'e4'),
      node('button', 'Cất lại: Cận cảnh ấn bản trên giá', 42, [], 'e5'),
    ]);
    const cdp2 = {
      send: vi.fn(async (_sessionId: unknown, method: string) => {
        if (method === 'Accessibility.getPartialAXTree')
          return {
            nodes: [
              ax('n', 'generic', '', { backendDOMNodeId: 40, parentId: 'r' }),
              ax('r', 'RootWebArea', '', { backendDOMNodeId: 1 }),
            ],
          };
        return {};
      }),
    };
    const ctx2 = {
      attach: async () => ({ cdp: cdp2 }),
      tab: () => ({ tabId: 1, probe, last: { observation: { tree: [overlay] } } }),
      controller: { registry: { findLive: () => undefined } },
    } as unknown as ToolContext;
    const detail = await describeCovering(ctx2, frame, 40);
    expect(detail.hint?.stack).toEqual([]);
    expect(detail.hint?.controls).toEqual([
      { ref: 'e5', label: 'button «Cất lại: Cận cảnh ấn bản trên giá»' },
      { ref: 'e4', label: 'button «Phóng to»' },
    ]);
  });
});
