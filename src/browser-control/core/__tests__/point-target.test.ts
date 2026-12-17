import { describe, expect, it, vi } from 'vitest';
import { Controller } from '../controller';
import type { CdpPort, FrameRecord, TabAttachment, TabHost } from '../ports';
import { pointFromShot } from '../geometry';

const mainFrame: FrameRecord = {
  frameId: 'main',
  parentFrameId: undefined,
  sessionId: undefined,
  loaderId: 'l1',
  url: 'http://site.test/',
  depth: 0,
  adFrame: false,
};

function attachmentWith(frames: FrameRecord[]): TabAttachment {
  return {
    tabId: 1,
    cdp: {
      tabId: 1,
      send: vi.fn(async () => ({})) as unknown as CdpPort['send'],
      on: vi.fn(() => () => undefined) as unknown as CdpPort['on'],
    },
    topology: { mainFrameId: () => 'main', frames: async () => frames, onFrameEvent: () => () => undefined },
    page: {} as TabAttachment['page'],
    detached: null,
    onDetach: () => () => undefined,
    close: async () => undefined,
  };
}

async function session(capabilities: string[] = ['vision']) {
  const controller = await Controller.create({
    attacher: { attach: async () => attachmentWith([mainFrame]) },
    tabs: {
      onRemoved: () => () => undefined,
      onNavigationTarget: () => () => undefined,
    } as unknown as TabHost,
    epochStore: { read: async () => null, write: async () => undefined },
  });
  const s = controller.createSession({ capabilities: capabilities as never });
  s.shareTab(1);
  return { controller, session: s };
}

describe('point mapping', () => {
  it('maps the image CSS pixel through the image origin and the tab scroll', () => {
    expect(pointFromShot({ origin: { x: 0, y: 0 } }, { x: 40, y: 30 }, { x: 0, y: 0 })).toEqual({
      page: { x: 40, y: 30 },
      viewport: { x: 40, y: 30 },
    });
    expect(pointFromShot({ origin: { x: 10, y: 20 } }, { x: 5, y: 6 }, { x: 3, y: 4 })).toEqual({
      page: { x: 15, y: 26 },
      viewport: { x: 12, y: 22 },
    });
  });

  it('a device scale of 2 needs no extra factor: the point is already the image’s CSS pixel', () => {
    // A 2× image of a 720×400 CSS-pixel viewport is 1440×800 device pixels; a click at CSS pixel (40, 20) maps as is.
    expect(pointFromShot({ origin: { x: 0, y: 0 } }, { x: 40, y: 20 }, { x: 0, y: 0 }).viewport).toEqual({
      x: 40,
      y: 20,
    });
  });
});

describe('point target freshness', () => {
  it('needs a screenshot first', async () => {
    const { session: s } = await session();
    const r = await s.call('click', { target: { x: 10, y: 10 } });
    expect(r.error?.code).toBe('TARGET_CHANGED');
    expect(r.error?.message).toMatch(/screenshot/i);
  });

  it('is refused once an action has happened since the screenshot', async () => {
    const { controller, session: s } = await session();
    controller.tabState(1).lastShot = {
      origin: { x: 0, y: 0 },
      scale: 1,
      cssWidth: 800,
      cssHeight: 600,
      actionSeq: -1,
      loaders: [['main', 'l1']],
      at: 0,
    };
    const r = await s.call('click', { target: { x: 10, y: 10 } });
    expect(r.error?.code).toBe('TARGET_CHANGED');
  });

  it('is refused once a frame has loaded a new document since the screenshot', async () => {
    const { controller, session: s } = await session();
    controller.tabState(1).lastShot = {
      origin: { x: 0, y: 0 },
      scale: 1,
      cssWidth: 800,
      cssHeight: 600,
      actionSeq: 0,
      loaders: [['main', 'old-document']],
      at: 0,
    };
    const r = await s.call('click', { target: { x: 10, y: 10 } });
    expect(r.error?.code).toBe('TARGET_CHANGED');
    expect(r.error?.message).toMatch(/new document/i);
  });

  it('needs the vision capability', async () => {
    const { session: s } = await session([]);
    const r = await s.call('click', { target: { x: 10, y: 10 } });
    expect(r.error?.code).toBe('CAPABILITY_DISABLED');
  });
});
