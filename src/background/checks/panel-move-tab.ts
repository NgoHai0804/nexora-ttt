// One shared conversation across tabs (no tab groups): a message sent in one tab's panel shows in another tab's panel.
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

defineCheck({
  name: 'panel-move-tab',
  title: 'One shared conversation across tabs',
  description: 'A message sent in one tab shows in another tab’s panel, with no tab group involved.',
  async run() {
    await seedFixtureModel();
    const a = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    const b = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-states.html`, active: false });
    await waitForLoad(a.id!);
    await waitForLoad(b.id!);
    const viewA = await chrome.tabs.create({ url: chrome.runtime.getURL(`/sidepanel.html#tab=${a.id}`) });
    await waitForLoad(viewA.id!);
    await sleep(600);
    const report: Record<string, unknown> = {};
    let viewB: chrome.tabs.Tab | undefined;
    try {
      await scriptReplies([{ text: 'A answered.' }]);
      await panel(a.id!, 'type-send', { text: 'Hello from tab A' });
      await waitForText(a.id!, 'A answered.');
      viewB = await chrome.tabs.create({ url: chrome.runtime.getURL(`/sidepanel.html#tab=${b.id}`), active: true });
      await waitForLoad(viewB.id!);
      await sleep(600);
      // The second tab's panel shows the same conversation and history.
      report.shared = await waitForText(b.id!, 'Hello from tab A')
        .then(() => true)
        .catch(() => false);
      report.ungrouped = (await chrome.tabs.query({})).every(t => t.groupId === -1);
      report.image = await chrome.tabs.captureVisibleTab(viewB.windowId, { format: 'png' });
      if (!report.shared || !report.ungrouped) throw new Error(JSON.stringify({ ...report, image: undefined }));
      return report;
    } finally {
      for (const t of [viewA, viewB, a, b]) if (t?.id) await chrome.tabs.remove(t.id).catch(() => undefined);
    }
  },
});
