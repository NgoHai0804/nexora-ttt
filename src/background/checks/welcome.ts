// Onboarding in the panel. With no model, the panel's readiness card in the composer says a model is needed, locks
// typing and links to Settings → Providers. There is no welcome page; the panel is the first surface on install.
import { DEFAULT_SETTINGS } from '@src/store/settings';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel } from './panel-chat';

defineCheck({
  name: 'welcome',
  title: 'Onboarding',
  description: 'The readiness card in the panel with no model, and its button to Settings → Providers.',
  async run() {
    await fetch('http://localhost:8787/__llm/reset', { method: 'POST' });
    const before = await chrome.storage.local.get(['nexora.providers', 'nexora.settings']);
    await chrome.storage.local.set({
      'nexora.providers': [],
      'nexora.settings': {
        ...DEFAULT_SETTINGS,
        ...(before['nexora.settings'] ?? {}),
        defaultModel: null,
      },
    });
    const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
    const view = await chrome.tabs.create({
      url: chrome.runtime.getURL(`/sidepanel.html#tab=${tab.id}`),
      active: true,
    });
    try {
      await waitForLoad(view.id!);
      await sleep(600);
      const readinessRead = await panel(tab.id!, 'read');
      const readiness = readinessRead.body;
      // With no model, nothing can be typed, attached or recorded.
      const locked =
        readinessRead.inputDisabled === true &&
        ['Add', 'Voice input'].every(label => (readinessRead.disabled ?? []).includes(label));
      const readinessImage = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
      // The card's button opens Settings → Providers.
      await panel(tab.id!, 'click', { label: 'Choose a model' });
      await sleep(400);
      const opened = await chrome.tabs.query({ url: chrome.runtime.getURL('/options.html*') });
      const settingsOpened = opened.some(t => t.url?.endsWith('/options.html#providers'));
      for (const t of opened) await chrome.tabs.remove(t.id!);
      const report = {
        settingsOpened,
        locked,
        readinessSaid:
          readiness.includes('Choose a model to start') && readiness.includes('Nexora needs a model to chat.'),
        readinessImage,
      };
      if (Object.values(report).includes(false)) {
        throw new Error(JSON.stringify({ ...report, readinessImage: undefined, ready: readiness.slice(-500) }));
      }
      return report;
    } finally {
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(tab.id!).catch(() => undefined);
      await chrome.storage.local.set({
        'nexora.providers': before['nexora.providers'] ?? [],
        'nexora.settings': before['nexora.settings'] ?? DEFAULT_SETTINGS,
      });
    }
  },
});
