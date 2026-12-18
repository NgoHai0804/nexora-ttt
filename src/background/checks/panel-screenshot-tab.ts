// "Screenshot of this tab" and screenshot thumbnails: the + menu captures the tab into an attachment the user sends with
// their own message, the image reaches a vision model after its fixed line, the agent's own screenshot reaches the model
// too, and its row in the activity block shows a thumbnail.
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { FIXTURE_PROVIDER, panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

const LLM = 'http://localhost:8787/__llm';
const requests = async () => (await (await fetch(`${LLM}/requests`)).json()) as Array<{ messages: unknown[] }>;

defineCheck({
  name: 'panel-screenshot-tab',
  title: 'Screenshot of this tab',
  description:
    'The + menu captures the tab into an attachment the user sends; the agent’s screenshot gets a thumbnail in its row.',
  async run() {
    await seedFixtureModel();
    await chrome.storage.local.set({
      'nexora.providers': [
        {
          ...FIXTURE_PROVIDER,
          models: [{ name: 'fixture-model', overrides: { contextWindow: 32_768, vision: true } }],
        },
      ],
    });
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    await waitForLoad(page.id!);
    const view = await chrome.tabs.create({
      url: chrome.runtime.getURL(`/sidepanel.html#tab=${page.id}`),
      active: true,
    });
    await waitForLoad(view.id!);
    await sleep(600);
    const id = page.id!;
    const report: Record<string, unknown> = {};
    try {
      // A fresh chat, so this check's one run is the only one in the transcript and its activity is easy to open.
      await panel(id, 'type-send', { text: '/new' });
      await sleep(500);
      // The agent's own screenshot reaches the model, and its row in the activity block shows a thumbnail.
      const clip = { x: 12, y: 24, width: 300, height: 140 };
      await scriptReplies([
        { toolCalls: [{ name: 'screenshot', input: { clip, scale: 2 } }] },
        { text: 'I saw the page.' },
      ]);
      await panel(id, 'type-send', { text: 'Take a look at this page.' });
      await waitForText(id, 'I saw the page.');
      const agentImage = JSON.stringify((await requests()).at(-1)?.messages ?? []);
      report.rowThumbnail = ((await panel(id, 'read')).activityImages ?? 0) > 0;
      await panel(id, 'click', { label: 'Open screenshot' });
      let state = await panel(id, 'read');
      for (let i = 0; i < 30 && !state.viewer?.width; i++) {
        await sleep(100);
        state = await panel(id, 'read');
      }
      report.clipOrigin = state.dialog.includes('x 12 · y 24 · 300 × 140 CSS px');
      report.fullResolution = !!state.viewer && state.viewer.width >= 600 && state.viewer.height >= 280;
      await panel(id, 'click', { label: '200%' });
      await sleep(100);
      report.zoomed = (await panel(id, 'read')).viewer?.displayed === (state.viewer?.width ?? 0) * 2;
      await panel(id, 'click', { label: 'Close' });
      await sleep(100);
      report.closed = !(await panel(id, 'read')).viewer;

      // The + menu captures the tab: the image becomes an attachment, and nothing is sent until the user sends.
      const sentBefore = (await requests()).length;
      await panel(id, 'click', { label: 'Add' });
      await sleep(100);
      await panel(id, 'click', { label: 'Screenshot of this tab' });
      // The region selector captures on release; the check cannot drag, so it asks for the whole tab through the hook.
      await sleep(200);
      await chrome.scripting.executeScript({
        target: { tabId: id },
        func: () => (globalThis as unknown as { __nexoraRegion?: { full?: () => void } }).__nexoraRegion?.full?.(),
      });
      let chip = 0;
      for (let i = 0; i < 40 && chip === 0; i++) {
        await sleep(100);
        chip = (await panel(id, 'read')).chipImages ?? 0;
      }
      report.capturedAsAttachment = chip > 0 && (await requests()).length === sentBefore;

      // The user adds words and sends: the one message carries both.
      await scriptReplies([{ text: 'A page with text and form controls.' }]);
      await panel(id, 'type-send', { text: 'What is on this page?' });
      await waitForText(id, 'A page with text and form controls.');
      const userImage = JSON.stringify((await requests()).at(-1)?.messages ?? []);
      report.userImageSent =
        /image_url/.test(userImage) && userImage.includes('The following image shows a file the user attached');
      report.agentImageSent =
        /image_url/.test(agentImage) && agentImage.includes('The following image shows a web page');
      report.image = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });

      const failed = Object.entries(report).filter(([k, v]) => k !== 'image' && v === false);
      if (failed.length)
        throw new Error(
          JSON.stringify({ ...report, image: undefined, body: (await panel(id, 'read')).body.slice(0, 600) }),
        );
      return report;
    } finally {
      await chrome.storage.local.set({ 'nexora.providers': [FIXTURE_PROVIDER] });
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
  },
});
