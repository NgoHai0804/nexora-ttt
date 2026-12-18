import { describe, expect, it, vi } from 'vitest';
import { Controller } from '../controller';
import type { HostTab, TabHost } from '../ports';

function hostTab(tabId: number, url: string, title: string): HostTab {
  return { tabId, windowId: 1, url, title, active: false, status: 'complete' };
}

async function sessionWithTabs() {
  const tabs: TabHost = {
    get: async tabId => hostTab(tabId, tabId === 1 ? 'https://game.test/' : 'https://other.test/', 'Tab'),
    list: async () => [
      hostTab(1, 'https://game.test/', 'Game'),
      hostTab(2, 'https://other.test/', 'Other'),
      hostTab(3, 'https://blocked.test/', 'Blocked'),
    ],
    open: vi.fn(),
    activate: vi.fn(),
    close: vi.fn(),
    onRemoved: () => () => undefined,
    onCreated: () => () => undefined,
    onNavigationTarget: () => () => undefined,
  };
  const controller = await Controller.create({
    attacher: { attach: vi.fn() },
    tabs,
    epochStore: { read: async () => null, write: async () => undefined },
  });
  const session = controller.createSession({ urlPolicy: { allow: [], deny: [], blocked: ['blocked.test'] } });
  session.shareTab(1);
  return session;
}

describe('tabs list outside the session', () => {
  it('lists other browser tabs and says why each is not in the session', async () => {
    const s = await sessionWithTabs();
    const r = await s.call('tabs', { action: 'list' });
    expect(r.ok).toBe(true);
    expect(r.data).toMatchObject({
      activeTabId: 1,
      tabs: [{ tabId: 1 }],
      otherTabs: [
        { tabId: 2, reason: 'not-in-session' },
        { tabId: 3, reason: 'blocked' },
      ],
    });
    expect(r.text).toContain('1 in session · 2 outside');
    expect(r.text).toContain('not shared; do not act on it');
    expect(r.text).toContain('blocked by policy');
  });

  it('names a close of a tab outside the session without pretending it exists', async () => {
    const s = await sessionWithTabs();
    const r = await s.call('tabs', { action: 'close', tabId: 2 });
    expect(r.error?.code).toBe('TAB_NOT_IN_SESSION');
    expect(r.error?.message).toContain('do not act on it');
  });
});
