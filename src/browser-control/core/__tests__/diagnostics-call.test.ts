import { describe, expect, it, vi } from 'vitest';
import { Controller } from '../controller';
import type { CdpPort, TabAttachment, TabHost } from '../ports';
import type {
  ConsoleData,
  NetworkBodyData,
  NetworkData,
  ResourceContentData,
  ResourceTreeData,
} from '../../protocol/results';
import { MASK } from '../perception/masking';
import { flattenResources } from '../tools/diagnostics';

type Handler = (params: unknown, sessionId: string | undefined) => void;

/** An attachment whose CDP records event handlers so a test can dispatch events, and answers the diagnostics commands. */
function fakeAttachment(tabId: number, resourceCount = 1) {
  const handlers = new Map<string, Handler[]>();
  const detachHandlers: Array<(info: { reason: string }) => void> = [];
  const cdp = {
    tabId,
    on: (method: string, handler: Handler) => {
      const list = handlers.get(method) ?? [];
      list.push(handler);
      handlers.set(method, list);
      return () => undefined;
    },
    send: vi.fn(async (_sessionId: unknown, method: string) => {
      if (method === 'Network.getResponseBody') return { body: '{"ok":true}', base64Encoded: false };
      if (method === 'Page.getResourceTree')
        return {
          frameTree: {
            frame: { id: 'main', url: 'http://site.test/', mimeType: 'text/html' },
            resources: [
              { url: 'http://site.test/app.js', type: 'Script', mimeType: 'text/javascript' },
              ...Array.from({ length: Math.max(0, resourceCount - 1) }, (_, i) => ({
                url: `http://site.test/extra${i}.js`,
                type: 'Script',
                mimeType: 'text/javascript',
              })),
            ],
          },
        };
      if (method === 'Page.getResourceContent') return { content: 'console.log(1)', base64Encoded: false };
      return {};
    }),
  };
  const attachment: TabAttachment = {
    tabId,
    cdp: cdp as unknown as CdpPort,
    topology: {
      mainFrameId: () => 'main',
      frames: async () => [
        {
          frameId: 'main',
          parentFrameId: undefined,
          sessionId: undefined,
          loaderId: 'l1',
          url: 'http://site.test/',
          depth: 0,
          adFrame: false,
        },
      ],
      onFrameEvent: vi.fn(() => () => undefined),
    },
    page: {} as TabAttachment['page'],
    detached: null,
    onDetach: handler => {
      detachHandlers.push(handler);
      return () => undefined;
    },
    close: vi.fn(async () => undefined),
  };
  const emit = (method: string, params: unknown, sessionId?: string) => {
    for (const handler of handlers.get(method) ?? []) handler(params, sessionId);
  };
  return { attachment, cdp, emit, detach: (reason: string) => detachHandlers.forEach(h => h({ reason })) };
}

const tabs = {
  onRemoved: () => () => undefined,
  onNavigationTarget: () => () => undefined,
  get: async (tabId: number) => ({
    tabId,
    windowId: 1,
    url: 'http://site.test/page',
    title: 'T',
    active: true,
    status: 'complete',
  }),
} as unknown as TabHost;

async function setup(resourceCount = 1) {
  const { attachment, cdp, emit, detach } = fakeAttachment(5, resourceCount);
  const controller = await Controller.create({
    attacher: { attach: vi.fn(async () => attachment) },
    tabs,
    epochStore: { read: async () => null, write: async () => undefined },
  });
  const session = controller.createSession();
  session.shareTab(5);
  await controller.attach(5);
  return { session, emit, detach, cdp };
}

describe('console tool', () => {
  it('returns recent messages inside the content boundary, and filters by level', async () => {
    const { session, emit } = await setup();
    emit('Runtime.consoleAPICalled', {
      type: 'error',
      args: [
        { type: 'string', value: 'boom' },
        { type: 'number', value: 42 },
      ],
      timestamp: 1000,
    });
    emit('Log.entryAdded', { entry: { level: 'warning', text: 'careful', timestamp: 1001 } });
    emit('Runtime.exceptionThrown', {
      timestamp: 1002,
      exceptionDetails: { exception: { description: 'Error: kaboom' } },
    });

    const all = await session.call('console', {});
    expect(all.ok).toBe(true);
    expect(all.text).toMatch(/<<<page-content [0-9a-f]{12} site=site\.test>>>/);
    expect(all.text).toContain('error: boom 42');
    expect(all.text).toContain('warning: careful');
    expect((all.data as ConsoleData).entries).toHaveLength(3);

    const errors = await session.call('console', { levels: ['exception'] });
    expect((errors.data as ConsoleData).entries.map(e => e.level)).toEqual(['exception']);
    expect(errors.text).toContain('Error: kaboom');
  });

  it('says so when nothing has been seen', async () => {
    const { session } = await setup();
    const result = await session.call('console', {});
    expect(result.ok).toBe(true);
    expect(result.text).toContain('No console messages');
  });
});

describe('network tool', () => {
  it('lists requests with the query stripped and sensitive headers masked', async () => {
    const { session, emit } = await setup();
    emit('Network.requestWillBeSent', {
      requestId: 'r1',
      type: 'XHR',
      documentURL: 'http://site.test/page',
      request: { method: 'POST', url: 'http://site.test/api/x?token=abc', headers: { Authorization: 'Bearer zz' } },
    });
    emit('Network.responseReceived', { requestId: 'r1', response: { status: 422, mimeType: 'application/json' } });
    emit('Network.loadingFinished', { requestId: 'r1' });

    const list = await session.call('network', {});
    expect(list.ok).toBe(true);
    expect(list.text).toContain('422');
    expect(list.text).toContain('/api/x?…');
    expect(list.text).not.toContain('token=abc');
    // The printed line carries the id the body view needs.
    expect(list.text).toContain('#r1');
    const data = list.data as NetworkData;
    expect(data.requests).toHaveLength(1);
    expect(data.requests[0].requestHeaders!.Authorization).toBe(MASK);
    expect(list.text).toMatch(/<<<page-content [0-9a-f]{12} /);
  });

  it('reads a response body and prints masked headers in the detail view', async () => {
    const { session, emit } = await setup();
    emit('Network.requestWillBeSent', {
      requestId: 'r1',
      type: 'XHR',
      documentURL: 'http://site.test/page',
      request: { method: 'POST', url: 'http://site.test/api/x', headers: { Authorization: 'Bearer zz' } },
    });
    emit('Network.responseReceived', { requestId: 'r1', response: { status: 200, mimeType: 'application/json' } });

    const body = await session.call('network', { view: 'body', requestId: 'r1' });
    expect(body.ok).toBe(true);
    expect((body.data as NetworkBodyData).content).toBe('{"ok":true}');
    expect(body.text).toContain('request header Authorization: ••••••');
    expect(body.text).not.toContain('Bearer zz');
  });

  it('refuses a body for an unknown request', async () => {
    const { session } = await setup();
    const missing = await session.call('network', { view: 'body', requestId: 'nope' });
    expect(missing.error?.code).toBe('NO_MATCH');
  });
});

describe('resource tool', () => {
  it('lists the tree and reads one resource', async () => {
    const { session } = await setup();
    const tree = await session.call('resource', {});
    expect(tree.ok).toBe(true);
    expect((tree.data as ResourceTreeData).resources.some(r => r.url.endsWith('app.js'))).toBe(true);
    expect(tree.text).toContain('app.js');

    const content = await session.call('resource', { action: 'content', url: 'http://site.test/app.js' });
    expect(content.ok).toBe(true);
    expect((content.data as ResourceContentData).content).toBe('console.log(1)');
    expect(content.text).toContain('console.log(1)');
  });

  it('reports resources left out by the limit, and flattens child frames in order', async () => {
    const { session } = await setup(205);
    const tree = await session.call('resource', {});
    const data = tree.data as ResourceTreeData;
    expect(data.resources).toHaveLength(200);
    expect(data.hidden).toBe(5);
    expect(tree.text).toContain('5 more resources were left out');

    const nested = {
      frame: { id: 'main', url: 'http://site.test/', mimeType: 'text/html' },
      resources: [{ url: 'http://site.test/a.js', type: 'Script', mimeType: 'text/javascript' }],
      childFrames: [
        {
          frame: { id: 'f1', url: 'http://site.test/f', mimeType: 'text/html' },
          resources: [{ url: 'http://site.test/b.js', type: 'Script', mimeType: 'text/javascript' }],
        },
      ],
    };
    expect(flattenResources(nested).map(r => r.url)).toEqual(['http://site.test/a.js', 'http://site.test/b.js']);
  });

  it('refuses content without a url', async () => {
    const { session } = await setup();
    const bad = await session.call('resource', { action: 'content' });
    expect(bad.error?.code).toBe('INVALID_ARGUMENT');
  });
});

describe('the diagnostics buffer is dropped on detach', () => {
  it('starts empty after the debugger detaches', async () => {
    const { session, emit, detach } = await setup();
    emit('Runtime.consoleAPICalled', { type: 'log', args: [{ type: 'string', value: 'before' }] });
    expect((await session.call('console', {})).text).toContain('before');
    detach('closed_by_layer');
    const after = await session.call('console', {});
    expect(after.text).not.toContain('before');
    expect(after.text).toContain('No console messages');
  });
});
