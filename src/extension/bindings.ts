// ControlScope: the tabs the agent controls. There are no tab groups: every http(s) tab of every window is in scope,
// except tabs on a blocked site and tabs the user opted out of, which stay open but are left alone. The one conversation
// and the opted-out tabs live in storage.session, since tab ids do not outlive the browser session. The panel's own page
// is the one non-http tab the conversation is shown on.
import { siteOf } from '@src/browser-control';
import type { RunStatus } from '@src/store/types';
import type { ScopeTab } from '@src/ui/protocol';

const KEY = 'nexora.scope';

interface ScopeState {
  /** The one conversation the browser is having; null before the first message. */
  live: string | null;
  /** Tabs the agent opened, which ending the conversation may close. */
  agent: number[];
  /** Tabs the user opted out of: left open, but the agent does not read or act on them. */
  excluded: number[];
}

let cache: ScopeState | null = null;

async function load(): Promise<ScopeState> {
  if (cache) return cache;
  const stored = (await chrome.storage.session.get(KEY))[KEY] as Partial<ScopeState> | undefined;
  cache = { live: stored?.live ?? null, agent: stored?.agent ?? [], excluded: stored?.excluded ?? [] };
  return cache;
}

async function save(): Promise<void> {
  if (cache) await chrome.storage.session.set({ [KEY]: cache });
}

export interface ScopeHooks {
  /** The sites the user blocked (a tab on one is not shared). */
  blocked(): string[];
  /**
   * The scope changed: its panels get the new list, its session the new tabs. Called with no tabs added or removed when
   * a tab's title, address or icon changed. `conversationId` is the live one when there is one; null before the first
   * message and for a panel showing an older conversation, which still gets the list.
   */
  changed(conversationId: string | null, added: number[], removed: number[]): void;
}

export class ControlScope {
  /** The tab that was visible before the current one, per window: a page-opened tab is put back behind it (5.3). */
  #previousActive = new Map<number, number>();
  #currentActive = new Map<number, number>();

  constructor(readonly hooks: ScopeHooks) {
    chrome.tabs.onRemoved.addListener(tabId => void this.#forget(tabId));
    chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
      const current = this.#currentActive.get(windowId);
      if (current !== undefined && current !== tabId) this.#previousActive.set(windowId, current);
      this.#currentActive.set(windowId, tabId);
    });
    chrome.tabs.onUpdated.addListener((tabId, info) => {
      // The panels show each tab's title, address and icon, which change as its page loads.
      if (info.title !== undefined || info.url !== undefined || info.favIconUrl !== undefined) void this.#shown(tabId);
    });
    // A tab opened, closed, moved or dragged between windows changes the list.
    const refresh = () => void this.#refresh();
    chrome.tabs.onCreated.addListener(refresh);
    chrome.tabs.onMoved.addListener(refresh);
    chrome.tabs.onAttached.addListener(refresh);
    chrome.tabs.onDetached.addListener(refresh);
    chrome.windows.onRemoved.addListener(refresh);
  }

  /** Whether a tab is the conversation's to read and act on: http(s), not opted out, not on a blocked site. */
  async #eligible(tab: chrome.tabs.Tab): Promise<boolean> {
    const url = tab.url ?? tab.pendingUrl ?? '';
    if (!/^https?:/i.test(url)) return false;
    const state = await load();
    if (tab.id !== undefined && state.excluded.includes(tab.id)) return false;
    const site = siteOf(url);
    return !(site && this.hooks.blocked().includes(site));
  }

  /** The tabs the agent controls now: every eligible http(s) tab of every window. */
  async scopeIds(): Promise<number[]> {
    const tabs = await chrome.tabs.query({});
    const out: number[] = [];
    for (const tab of tabs) if (tab.id !== undefined && (await this.#eligible(tab))) out.push(tab.id);
    return out;
  }

  /** The one conversation, if this tab is in scope or is the panel's own page. */
  async conversationOf(tabId: number): Promise<string | null> {
    const state = await load();
    if (!state.live) return null;
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) return null;
    const url = tab.url ?? tab.pendingUrl ?? '';
    return (await this.#eligible(tab)) || url.startsWith(chrome.runtime.getURL('')) ? state.live : null;
  }

  /** The conversation a tab belongs to: the one live conversation, when the tab is in scope. */
  async resolve(tabId: number): Promise<string | null> {
    return this.conversationOf(tabId);
  }

  /** The one live conversation, if there is one. */
  async liveId(): Promise<string | null> {
    return (await load()).live;
  }

  /** The conversation's tabs: every tab in scope (there is one conversation, the same for all of them). */
  async tabsOf(_conversationId: string): Promise<number[]> {
    return this.scopeIds();
  }

  /** Every tab in scope: the same set for the one conversation, asked without naming it. */
  async scopedTabs(): Promise<number[]> {
    return this.scopeIds();
  }

  async originOf(tabId: number): Promise<ScopeTab['origin'] | null> {
    const state = await load();
    if (state.excluded.includes(tabId) || !state.live) return null;
    return state.agent.includes(tabId) ? 'agent' : 'user';
  }

  /** The pages the panel lists: every http(s) tab, with the ones left out marked and why. */
  async scopeTabs(_conversationId = ''): Promise<ScopeTab[]> {
    const state = await load();
    const blocked = this.hooks.blocked();
    const out: ScopeTab[] = [];
    for (const tab of await chrome.tabs.query({})) {
      if (tab.id === undefined) continue;
      const url = tab.url ?? tab.pendingUrl ?? '';
      if (!/^https?:/i.test(url)) continue;
      const site = siteOf(url);
      const isBlocked = !!site && blocked.includes(site);
      const optedOut = state.excluded.includes(tab.id);
      const origin: ScopeTab['origin'] = state.agent.includes(tab.id) ? 'agent' : 'user';
      out.push({
        tabId: tab.id,
        title: tab.title ?? '',
        url,
        favIconUrl: tab.favIconUrl,
        origin,
        excluded: isBlocked || optedOut,
        excludedReason: isBlocked ? 'blocked' : optedOut ? 'user' : undefined,
      });
    }
    return out;
  }

  /**
   * Shares a tab with a conversation. With one conversation this mainly clears an opt-out and records the agent's own
   * tabs. A tab on a blocked site stays out.
   */
  async add(
    conversationId: string,
    tabId: number,
    origin: ScopeTab['origin'],
    _options: { move?: boolean } = {},
  ): Promise<{ ok: true } | { ok: false; reason: 'blocked' | 'owned' | 'gone'; owner?: string }> {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) return { ok: false, reason: 'gone' };
    const site = siteOf(tab.url ?? tab.pendingUrl ?? '');
    if (site && this.hooks.blocked().includes(site)) return { ok: false, reason: 'blocked' };
    const state = await load();
    state.live = conversationId;
    state.excluded = state.excluded.filter(id => id !== tabId);
    if (origin === 'agent' && !state.agent.includes(tabId)) state.agent.push(tabId);
    await save();
    this.hooks.changed(conversationId, [tabId], []);
    return { ok: true };
  }

  /** The user opted a tab out: it stays open, but the agent leaves it alone. */
  async remove(_conversationId: string, tabId: number): Promise<void> {
    const state = await load();
    if (!state.excluded.includes(tabId)) state.excluded.push(tabId);
    await save();
    this.hooks.changed(state.live, [], [tabId]);
  }

  /** Opting a tab back in. */
  async include(tabId: number): Promise<void> {
    const state = await load();
    if (!state.excluded.includes(tabId)) return;
    state.excluded = state.excluded.filter(id => id !== tabId);
    await save();
    this.hooks.changed(state.live, [tabId], []);
  }

  /** Detaching is the old per-tab idea; with one conversation there is nothing to detach. */
  async detach(_tabId: number): Promise<void> {}

  /** Makes a conversation the one live one (a past conversation taken up by acting in its panel). */
  async makeLive(conversationId: string): Promise<void> {
    const state = await load();
    if (state.live === conversationId) return;
    state.live = conversationId;
    await save();
    this.hooks.changed(conversationId, [], []);
  }

  /** New chat: the current conversation is left in history, and the browser starts a fresh one. */
  async reset(): Promise<void> {
    const state = await load();
    const previous = state.live;
    state.live = null;
    state.agent = [];
    state.excluded = [];
    await save();
    if (previous) this.hooks.changed(previous, [], []);
  }

  /**
   * The end of a conversation: the tabs the agent opened are closed when the user said so, and it stops being the live
   * one.
   */
  async release(conversationId: string, closeAgentTabs: boolean): Promise<void> {
    const state = await load();
    if (closeAgentTabs) {
      for (const tabId of state.agent) await chrome.tabs.remove(tabId).catch(() => undefined);
    }
    state.agent = [];
    if (state.live === conversationId) state.live = null;
    await save();
  }

  async agentTabCount(conversationId: string): Promise<number> {
    const state = await load();
    return state.live === conversationId ? state.agent.length : 0;
  }

  /** The toolbar badge on the conversation's tabs. There is no group title or colour any more. */
  async status(conversationId: string, status: RunStatus, _title: string): Promise<void> {
    const text = status === 'awaiting_user' || status === 'interrupted' ? '!' : status === 'running' ? '•' : '';
    for (const tabId of await this.scopeIds()) {
      await chrome.action.setBadgeText({ tabId, text }).catch(() => undefined);
      if (text) {
        await chrome.action
          .setBadgeBackgroundColor({ tabId, color: text === '!' ? '#d97706' : '#2563eb' })
          .catch(() => undefined);
      }
    }
  }

  /**
   * The watching rule: the view follows the agent only while the user is on an in-scope tab. Never focuses a window.
   */
  async watching(): Promise<boolean> {
    const ids = await this.scopeIds();
    if (!ids.length) return false;
    const active = await chrome.tabs.query({ active: true });
    return active.some(tab => tab.id !== undefined && ids.includes(tab.id));
  }

  /** A page opened a tab from a background tab and Chrome brought it forward: the user's tab goes back on top. */
  async restoreView(tabId: number): Promise<void> {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab?.active) return;
    const previous = this.#previousActive.get(tab.windowId);
    if (previous !== undefined) await chrome.tabs.update(previous, { active: true }).catch(() => undefined);
  }

  async #shown(tabId: number): Promise<void> {
    const state = await load();
    if (!(await this.#eligible((await chrome.tabs.get(tabId).catch(() => null)) ?? ({ url: '' } as chrome.tabs.Tab))))
      return;
    this.hooks.changed(state.live, [], []);
  }

  /** A tab list change: the panels get the new list. */
  async #refresh(): Promise<void> {
    const state = await load();
    this.hooks.changed(state.live, [], []);
  }

  async #forget(tabId: number): Promise<void> {
    const state = await load();
    const hadAgent = state.agent.includes(tabId);
    const hadExcluded = state.excluded.includes(tabId);
    state.agent = state.agent.filter(id => id !== tabId);
    state.excluded = state.excluded.filter(id => id !== tabId);
    if (hadAgent || hadExcluded) await save();
    this.hooks.changed(state.live, [], [tabId]);
  }
}
