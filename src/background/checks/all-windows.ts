// Every window's tabs are controlled, with no tab group: a tab opened in a second window shows in the pages list and the
// agent reads it.
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

async function until(read: () => Promise<boolean>, what: string): Promise<boolean> {
  for (let i = 0; i < 50; i++) {
    if (await read()) return true;
    await sleep(150);
  }
  throw new Error(`${what}: not seen`);
}

defineCheck({
  name: 'all-windows',
  title: 'Tabs of every window',
  description: 'A tab in a second window is in scope: the pages list shows it and the agent reads it.',
  async run() {
    await seedFixtureModel();
    const start = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    await waitForLoad(start.id!);
    const win = await chrome.windows.create({ url: `${FIXTURE_ORIGIN}/c-effects.html`, focused: false });
    const other = win?.tabs?.[0]?.id;
    if (other === undefined) throw new Error('no tab in the second window');
    await waitForLoad(other);
    const view = await chrome.tabs.create({
      url: chrome.runtime.getURL(`/sidepanel.html#tab=${start.id}`),
      active: true,
    });
    await waitForLoad(view.id!);
    await sleep(600);
    const report: Record<string, unknown> = {};
    try {
      await panel(start.id!, 'click', { label: 'Pages in this chat' });
      await sleep(400);
      report.listed = await until(
        async () => (await panel(start.id!, 'read')).body.includes('Effects'),
        'the other window’s page shows in the list',
      );
      await scriptReplies([
        { toolCalls: [{ name: 'read', input: { tabId: other } }] },
        { toolCalls: [{ name: 'done', input: { outcome: 'success', summary: 'Read the other window.' } }] },
      ]);
      await panel(start.id!, 'type-send', { text: 'Read the other window' });
      report.read = await waitForText(start.id!, 'Read the other window.')
        .then(() => true)
        .catch(() => false);
      if (!report.listed || !report.read) throw new Error(JSON.stringify(report));
      return report;
    } finally {
      for (const t of [view.id, start.id, other]) await chrome.tabs.remove(t!).catch(() => undefined);
      if (win?.id !== undefined) await chrome.windows.remove(win.id).catch(() => undefined);
    }
  },
});
