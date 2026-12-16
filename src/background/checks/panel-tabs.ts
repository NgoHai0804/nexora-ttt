// Every open tab is controlled, with no tab groups: a tab the agent opens is in scope at once and never grouped, the
// pages list shows it, and deleting the conversation closes the tabs the agent opened.
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  for (let i = 0; i < 50; i++) {
    const v = await read();
    if (ok(v)) return v;
    await sleep(150);
  }
  throw new Error(`${what}: ${JSON.stringify(await read())}`);
}

defineCheck({
  name: 'panel-tabs',
  title: 'Pages the agent controls',
  description: 'Every open tab is in scope with no tab group; an agent-opened tab shows in the list; delete closes it.',
  async run() {
    await seedFixtureModel();
    await scriptReplies([
      { toolCalls: [{ name: 'tabs', input: { action: 'open', url: `${FIXTURE_ORIGIN}/c-effects.html` } }] },
      { toolCalls: [{ name: 'done', input: { outcome: 'success', summary: 'Opened the effects page.' } }] },
    ]);
    const start = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    const other = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/index.html`, active: false });
    await waitForLoad(start.id!);
    await waitForLoad(other.id!);
    const view = await chrome.tabs.create({
      url: chrome.runtime.getURL(`/sidepanel.html#tab=${start.id}`),
      active: true,
    });
    await waitForLoad(view.id!);
    await sleep(600);
    const id = start.id!;
    const report: Record<string, unknown> = {};
    try {
      await panel(id, 'type-send', { text: 'Open the effects page' });
      await waitForText(id, 'Opened the effects page.');
      const agentTab = await until(
        async () => (await chrome.tabs.query({})).find(t => t.url?.includes('c-effects')),
        t => t !== undefined,
        'the agent opened the effects page',
      );
      // No tab groups: nothing the extension controls is grouped.
      report.ungrouped = (await chrome.tabs.query({})).every(t => t.groupId === -1);
      if (!report.ungrouped) throw new Error('a tab was grouped');
      // The pages list shows the agent's page (the frame folds once it holds more than one page).
      await panel(id, 'click', { label: 'Pages in this chat' });
      await sleep(300);
      report.agentPage = await until(
        async () => (await panel(id, 'read')).body.split('\n').find(l => l.startsWith('Effects')),
        line => line !== undefined,
        'the agent’s page shows in the list',
      );

      // Delete the conversation and close the tabs the agent opened.
      await panel(id, 'click', { label: 'History' });
      await sleep(400);
      await panel(id, 'click', { label: 'Delete' });
      await sleep(200);
      const ask = (await panel(id, 'read')).dialog;
      report.deleteQuestion = ask.split('\n').find(l => l.startsWith('Also close'));
      await panel(id, 'click', { label: 'Close them' });
      await until(
        async () => (await chrome.tabs.get(agentTab!.id!).catch(() => null)) === null,
        v => v,
        'agent tab closed',
      );
      report.agentTabClosed = true;
      return report;
    } finally {
      for (const t of [view.id, start.id, other.id]) await chrome.tabs.remove(t!).catch(() => undefined);
    }
  },
});
