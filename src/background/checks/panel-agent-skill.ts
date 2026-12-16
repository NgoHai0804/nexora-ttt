// Agent-authored skills in the product, end to end (spec 006): the fake model proposes a skill, the panel shows the
// card, approving stores it as the agent's and off, an update shows a diff and keeps it off, Settings shows the source
// and the off state, the prompt leaves it out, and declining writes nothing.
import { deleteConversation } from '@src/store/conversations';
import { removeLive } from '@src/store/settings';
import { deleteSkill, listSkills } from '@src/store/skills';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

const options = (op: string, extra: Record<string, unknown> = {}) =>
  chrome.runtime.sendMessage({ nbTest: 'options', op, ...extra }) as Promise<{ ok: boolean; body?: string }>;

async function panelBody(tabId: number, text: string, timeoutMs = 10_000): Promise<string> {
  const end = Date.now() + timeoutMs;
  let body = '';
  while (Date.now() < end) {
    body = (await panel(tabId, 'read')).body;
    if (body.includes(text)) return body;
    await sleep(200);
  }
  throw new Error(`"${text}" did not appear in the panel:\n${body}`);
}

async function lastSystemPrompt(): Promise<string> {
  const requests = (await (await fetch('http://localhost:8787/__llm/requests')).json()) as Array<{
    messages: Array<{ role: string; content: unknown }>;
  }>;
  const system = requests.at(-1)?.messages.find(m => m.role === 'system');
  return typeof system?.content === 'string' ? system.content : '';
}

defineCheck({
  name: 'panel-agent-skill',
  title: 'Agent-authored skills',
  description:
    "The fake model proposes a skill; the card shows it, approving saves it as the agent's and off, an update shows a diff and stays off, Settings shows the source, the prompt leaves it out, and Cancel writes nothing.",
  async run() {
    await seedFixtureModel();
    for (const s of await listSkills()) await deleteSkill(s.id);
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    await waitForLoad(page.id!);
    const view = await chrome.tabs.create({
      url: chrome.runtime.getURL(`/sidepanel.html#tab=${page.id}`),
      active: true,
    });
    await waitForLoad(view.id!);
    await sleep(800);
    const id = page.id!;
    try {
      await panel(id, 'click', { label: 'New chat' });
      await sleep(400);

      // Create: the card shows the name, the sites and the instructions; approving stores it off.
      await scriptReplies([
        {
          toolCalls: [
            {
              name: 'skills',
              input: {
                action: 'save',
                name: 'panel-agent-skill',
                description: 'Fill the text page',
                body: 'Read the page.\nUse the form.',
              },
            },
          ],
        },
        { toolCalls: [{ name: 'done', input: { outcome: 'success', summary: 'Saved the skill.' } }] },
      ]);
      await panel(id, 'type-send', { text: 'Create a skill for this page.' });
      const card = await panelBody(id, 'Save /panel-agent-skill as a skill?');
      const showsBody = card.includes('Read the page.') && card.includes('Use the form.');
      await panel(id, 'click', { label: 'Save (off)' });
      await waitForText(id, 'Saved the skill.', 20_000);
      const created = (await listSkills()).find(s => s.name === 'panel-agent-skill');

      // Update: the card shows the line diff; approving changes the body and keeps it off.
      await scriptReplies([
        {
          toolCalls: [
            {
              name: 'skills',
              input: { action: 'update', name: 'panel-agent-skill', body: 'Read the page.\nPress Publish.' },
            },
          ],
        },
        { toolCalls: [{ name: 'done', input: { outcome: 'success', summary: 'Updated the skill.' } }] },
      ]);
      await panel(id, 'type-send', { text: 'Improve the skill.' });
      const updateCard = await panelBody(id, 'Update the skill /panel-agent-skill?');
      const showsDiff = updateCard.includes('- Use the form.') && updateCard.includes('+ Press Publish.');
      await panel(id, 'click', { label: 'Save (off)' });
      await waitForText(id, 'Updated the skill.', 20_000);
      const updated = (await listSkills()).find(s => s.name === 'panel-agent-skill');

      // Settings shows the source and that the agent's skill is off.
      const settings = await chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#skills'), active: true });
      await waitForLoad(settings.id!);
      await sleep(800);
      const settingsPage = (await options('read')).body ?? '';
      await chrome.tabs.remove(settings.id!);
      const settingsShows =
        settingsPage.includes('/panel-agent-skill') &&
        settingsPage.includes('Off until you turn it on') &&
        settingsPage.includes('Agent');

      // A new conversation's prompt leaves the skill out: it is off.
      await panel(id, 'click', { label: 'New chat' });
      await sleep(400);
      await scriptReplies([{ text: 'Kq9Off.' }]);
      await panel(id, 'type-send', { text: 'Say the marker.' });
      await waitForText(id, 'Kq9Off', 20_000);
      const prompt = await lastSystemPrompt();
      const promptLeavesItOut = !prompt.includes('panel-agent-skill');

      // Decline: the card opens, Cancel writes nothing, and the run carries on.
      await scriptReplies([
        {
          toolCalls: [
            {
              name: 'skills',
              input: {
                action: 'save',
                name: 'panel-declined-skill',
                description: 'A skill the user will refuse',
                body: 'Do not save this.',
              },
            },
          ],
        },
        { toolCalls: [{ name: 'done', input: { outcome: 'success', summary: 'Skipped the skill.' } }] },
      ]);
      await panel(id, 'type-send', { text: 'Create another skill.' });
      await panelBody(id, 'Save /panel-declined-skill as a skill?');
      await panel(id, 'click', { label: 'Cancel' });
      await waitForText(id, 'Skipped the skill.', 20_000);
      const declined = !(await listSkills()).some(s => s.name === 'panel-declined-skill');

      const report = {
        showsBody,
        createdSource: created?.source === 'agent',
        createdOff: created?.enabled === false,
        showsDiff,
        updatedBody: updated?.body === 'Read the page.\nPress Publish.',
        stillOff: updated?.enabled === false,
        settingsShows,
        promptLeavesItOut,
        declined,
      };
      const failed = Object.entries(report).filter(([, value]) => value === false);
      if (failed.length) throw new Error(JSON.stringify({ ...report, card: card.slice(-800) }));
      return report;
    } finally {
      for (const s of await listSkills()) await deleteSkill(s.id);
      const scope = (await chrome.storage.session.get('nexora.scope'))['nexora.scope'] as
        { live?: string | null } | undefined;
      await panel(id, 'click', { label: 'New chat' }).catch(() => undefined);
      await sleep(300);
      if (scope?.live) {
        await deleteConversation(scope.live).catch(() => undefined);
        await removeLive(scope.live).catch(() => undefined);
      }
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
  },
});
