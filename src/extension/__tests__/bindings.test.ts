// ControlScope without a browser: the scope is every http(s) tab of every window, minus blocked sites and tabs the user
// opted out of; the panel's own page still shows the conversation. The module keeps a cache, so each test loads it fresh.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { siteOf } from '@src/browser-control';

const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() });

interface Tab {
  id: number;
  url: string;
  title?: string;
  favIconUrl?: string;
  windowId?: number;
  active?: boolean;
}

/** A chrome with a session store, the tabs given, and the listeners ControlScope registers. */
function fakeChrome(tabs: Tab[]) {
  const session: Record<string, unknown> = {};
  const area = (data: Record<string, unknown>) => ({
    get: vi.fn(async (keys: string | string[]) => {
      const list = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(list.filter(k => k in data).map(k => [k, data[k]]));
    }),
    set: vi.fn(async (items: Record<string, unknown>) => void Object.assign(data, items)),
    remove: vi.fn(async (key: string) => void delete data[key]),
  });
  const store: Tab[] = tabs.map(t => ({ windowId: 1, active: false, ...t }));
  const badge: Array<[number, string]> = [];
  vi.stubGlobal('chrome', {
    storage: { session: area(session) },
    tabs: {
      query: vi.fn(async () => store),
      get: vi.fn(async (id: number) => {
        const t = store.find(x => x.id === id);
        if (!t) throw new Error('no such tab');
        return t;
      }),
      onRemoved: event(),
      onActivated: event(),
      onUpdated: event(),
      onCreated: event(),
      onMoved: event(),
      onAttached: event(),
      onDetached: event(),
    },
    windows: { onRemoved: event() },
    action: {
      setBadgeText: vi.fn(async (o: { tabId: number; text: string }) => void badge.push([o.tabId, o.text])),
      setBadgeBackgroundColor: vi.fn(async () => undefined),
    },
    runtime: { getURL: (p: string) => `chrome-extension://test/${p.replace(/^\//, '')}` },
  });
  return { store, session, badge };
}

/** Builds a ControlScope over a fresh module load, since its state cache is module-level. */
async function make(tabs: Tab[], blocked: string[] = [], changes: Array<[string | null, number[], number[]]> = []) {
  const chrome = fakeChrome(tabs);
  const { ControlScope } = await import('../bindings');
  const scope = new ControlScope({
    blocked: () => blocked,
    changed: (conversationId, added, removed) => void changes.push([conversationId, added, removed]),
  });
  return { scope, changes, ...chrome };
}

const BLOCKED_URL = 'https://blocked.example/x';
const blockedSite = siteOf(BLOCKED_URL);

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe('ControlScope', () => {
  it('is every http(s) tab, minus chrome pages and blocked sites', async () => {
    const { scope } = await make(
      [
        { id: 1, url: 'https://a.example/x' },
        { id: 2, url: 'chrome://settings' },
        { id: 3, url: BLOCKED_URL },
        { id: 4, url: 'http://ok.example/z' },
      ],
      [blockedSite],
    );
    expect(await scope.scopeIds()).toEqual([1, 4]);
  });

  it('is one conversation for every in-scope tab, and for the panel’s own page', async () => {
    const panelUrl = 'chrome-extension://test/sidepanel.html';
    const { scope } = await make([
      { id: 1, url: 'https://a.example/x' },
      { id: 2, url: 'chrome://settings' },
      { id: 3, url: panelUrl },
    ]);
    expect(await scope.conversationOf(1)).toBe(null);
    await scope.add('c1', 1, 'start');
    expect(await scope.liveId()).toBe('c1');
    expect(await scope.conversationOf(1)).toBe('c1');
    expect(await scope.conversationOf(2)).toBe(null);
    expect(await scope.conversationOf(3)).toBe('c1');
  });

  it('leaves a page out and takes it back', async () => {
    const { scope } = await make([
      { id: 1, url: 'https://a.example/x' },
      { id: 2, url: 'https://b.example/y' },
    ]);
    await scope.add('c1', 1, 'start');
    await scope.remove('c1', 2);
    expect(await scope.scopeIds()).toEqual([1]);
    const [row] = (await scope.scopeTabs('c1')).filter(t => t.tabId === 2);
    expect(row.excluded).toBe(true);
    expect(row.excludedReason).toBe('user');
    await scope.include(2);
    expect(await scope.scopeIds()).toEqual([1, 2]);
  });

  it('New chat leaves no live conversation', async () => {
    const { scope } = await make([{ id: 1, url: 'https://a.example/x' }]);
    await scope.add('c1', 1, 'start');
    await scope.reset();
    expect(await scope.liveId()).toBe(null);
    expect(await scope.conversationOf(1)).toBe(null);
  });

  it('tells the panels of an opt-out with no live conversation, so the list still refreshes', async () => {
    const { scope, changes } = await make([
      { id: 1, url: 'https://a.example/x' },
      { id: 2, url: 'https://b.example/y' },
    ]);
    changes.length = 0;
    await scope.remove('c1', 2);
    expect(changes).toContainEqual([null, [], [2]]);
    await scope.include(2);
    expect(changes).toContainEqual([null, [2], []]);
  });

  it('removes and includes a page with an empty conversation id, before any conversation exists', async () => {
    const { scope } = await make([
      { id: 1, url: 'https://a.example/x' },
      { id: 2, url: 'https://b.example/y' },
    ]);
    await scope.remove('', 2);
    expect(await scope.scopeIds()).toEqual([1]);
    await scope.include(2);
    expect(await scope.scopeIds()).toEqual([1, 2]);
  });

  it('marks a blocked page and never lets it in', async () => {
    const { scope } = await make([{ id: 1, url: BLOCKED_URL }], [blockedSite]);
    const result = await scope.add('c1', 1, 'start');
    expect(result).toEqual({ ok: false, reason: 'blocked' });
    const [row] = await scope.scopeTabs('c1');
    expect(row.excludedReason).toBe('blocked');
  });

  it('puts the run badge on the conversation’s tabs only', async () => {
    const { scope, badge } = await make([{ id: 1, url: 'https://a.example/x' }]);
    await scope.add('c1', 1, 'start');
    await scope.status('c1', 'running', 'A chat');
    expect(badge).toEqual([[1, '•']]);
  });
});
