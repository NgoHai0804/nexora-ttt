// The `tabs` tool: the session's tabs. `open` and `close` are in navigate.ts, with the navigation policy.
import { LayerError } from '../../protocol/errors';
import type { TabsArgs } from '../../protocol/schemas';
import type { OtherTabInfo, TabInfo, TabsData } from '../../protocol/results';
import type { ToolContext, ToolOutcome } from '../controller';
import { allows } from '../url-policy';
import { closeTab, openTab } from './navigate';
import { quote } from '../text';

const MAX_OTHER_TABS = 20;

export async function sessionTabs(ctx: ToolContext): Promise<TabsData> {
  const tabs: TabInfo[] = [];
  for (const tabId of ctx.session.tabIds()) {
    const tab = await ctx.controller.host.tabs.get(tabId);
    if (!tab) {
      ctx.session.forgetTab(tabId);
      continue;
    }
    tabs.push({ tabId, url: tab.url, title: tab.title, active: tabId === ctx.session.activeTabId });
  }
  let otherTabs: OtherTabInfo[] | undefined;
  try {
    const hostTabs = ctx.controller.host.tabs;
    const listed = typeof hostTabs.list === 'function' ? await hostTabs.list() : [];
    const held = new Set(tabs.map(t => t.tabId));
    const others = listed.filter(t => !held.has(t.tabId)).slice(0, MAX_OTHER_TABS);
    if (others.length) {
      otherTabs = others.map(t => ({
        tabId: t.tabId,
        url: t.url,
        title: t.title,
        reason: allows(ctx.session.urlPolicy, t.url) ? 'not-in-session' : 'blocked',
      }));
    }
  } catch {
    // The host cannot list tabs: only the session's own are reported.
  }
  return { tabs, activeTabId: ctx.session.activeTabId, ...(otherTabs ? { otherTabs } : {}) };
}

/** One line per tab, the tool's own, with the page's title and address quoted. */
function render(data: TabsData): string[] {
  const session = data.tabs.map(
    t => `${t.active ? '*' : ' '} tab ${t.tabId} · ${quote(t.title || '(untitled)')} · ${quote(t.url)}`,
  );
  const others = (data.otherTabs ?? []).map(
    t =>
      `  tab ${t.tabId} · ${quote(t.title || '(untitled)')} · ${quote(t.url)} · not in session (${t.reason === 'blocked' ? 'blocked by policy' : 'not shared; do not act on it'})`,
  );
  return [...session, ...others];
}

export async function tabs(ctx: ToolContext, args: TabsArgs): Promise<ToolOutcome<TabsData>> {
  switch (args.action) {
    case 'list':
      break;
    case 'select': {
      if (args.tabId === undefined) throw new LayerError('INVALID_ARGUMENT', 'tabs select needs tabId');
      ctx.session.setActive(args.tabId);
      // The session's current tab changes; whether it also becomes the visible tab is the host's decision, and the
      // window is never focused.
      if (await ctx.session.shouldReveal(args.tabId)) await ctx.controller.host.tabs.activate(args.tabId);
      break;
    }
    case 'open':
      return openTab(ctx, args);
    case 'close':
      return closeTab(ctx, args);
  }
  const data = await sessionTabs(ctx);
  const outside = data.otherTabs?.length ? ` · ${data.otherTabs.length} outside` : '';
  return { data, lines: [`tabs · ${data.tabs.length} in session${outside}`, ...render(data)] };
}
