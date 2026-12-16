// Skills in the product, end to end. A skill the user may run shows where shortcuts show; typed as `/name` it waits in
// the composer as a chip until the user sends it with their own words, and its instructions reach the model while the
// chat shows only the chip; a skill that is model-only is not offered to the user; Settings → Skills lists both with
// their source. The model's own loading of a skill is covered by scenario set S.
import { deleteConversation } from '@src/store/conversations';
import { removeLive } from '@src/store/settings';
import { deleteSkill, listSkills, saveSkill } from '@src/store/skills';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

const options = (op: string, extra: Record<string, unknown> = {}) =>
  chrome.runtime.sendMessage({ nbTest: 'options', op, ...extra }) as Promise<{ ok: boolean; body?: string }>;

async function lastUserText(): Promise<string> {
  const requests = (await (await fetch('http://localhost:8787/__llm/requests')).json()) as Array<{
    messages: Array<{ role: string; content: unknown }>;
  }>;
  return (requests.at(-1)?.messages ?? [])
    .filter(m => m.role === 'user')
    .flatMap(m =>
      typeof m.content === 'string' ? [m.content] : (m.content as Array<{ text?: string }>).map(p => p.text ?? ''),
    )
    .join('\n');
}

defineCheck({
  name: 'panel-skills',
  title: 'Skills',
  description:
    "A user-invocable skill shows in the new-chat quick start and waits in the composer when run with /name, then sends its instructions to the model with the user's words while the chat shows only the /name chip; a model-only skill is not offered to the user; Settings → Skills lists both with their source.",
  async run() {
    await seedFixtureModel();
    for (const s of await listSkills()) await deleteSkill(s.id);
    const bodyMarker = 'SkillBody the model should receive.';
    await saveSkill({
      name: 'panel-run',
      description: 'Run the panel skill',
      body: bodyMarker,
      userInvocable: true,
      modelInvocable: true,
      siteScope: [],
      pinned: true,
    });
    await saveSkill({
      name: 'agent-only',
      description: 'Agent only skill',
      body: 'Hidden body.',
      userInvocable: false,
      modelInvocable: true,
      siteScope: [],
      pinned: true,
    });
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
      // A previous check may have left its conversation live; start from an empty panel so the quick start shows.
      await panel(id, 'click', { label: 'New chat' });
      await sleep(400);
      const empty = await panel(id, 'read');
      // The pinned user-invocable skill shows as a quick start; the model-only one never does.
      const quickStart = empty.body.includes('Run the panel skill') && !empty.body.includes('Agent only skill');

      // `/panel-run` puts the skill in the composer as a chip and waits; the next message sends it with the user's words.
      await scriptReplies([{ text: 'Kq9Skill.' }]);
      await panel(id, 'type-send', { text: '/panel-run' });
      await sleep(300);
      const waiting = await panel(id, 'read');
      const waitsForUser = waiting.body.includes('/panel-run');
      await panel(id, 'type-send', { text: 'Use the form.' });
      const after = await waitForText(id, 'Kq9Skill', 20_000);
      const userText = await lastUserText();
      const sentBody = userText.includes(bodyMarker);
      const typedShown = after.transcript.includes('Use the form.');
      const messageShown = after.transcript.includes('Kq9Skill');
      const chipShown = after.transcript.includes('/panel-run');
      const bodyHidden = !after.transcript.includes(bodyMarker);

      const settings = await chrome.tabs.create({
        url: chrome.runtime.getURL('/options.html#skills'),
        active: true,
      });
      await waitForLoad(settings.id!);
      await sleep(800);
      const settingsPage = (await options('read')).body ?? '';
      await chrome.tabs.remove(settings.id!);

      const report = {
        quickStart,
        waitsForUser,
        typedShown,
        sentBody,
        messageShown,
        chipShown,
        bodyHidden,
        settingsListsRunner: settingsPage.includes('/panel-run'),
        settingsListsAgentOnly: settingsPage.includes('/agent-only'),
      };
      const failed = Object.entries(report).filter(([, v]) => v === false);
      if (failed.length) {
        throw new Error(
          JSON.stringify({
            ...report,
            empty: empty.body.slice(-300),
            userText: userText.slice(0, 600),
          }),
        );
      }
      return report;
    } finally {
      for (const s of await listSkills()) await deleteSkill(s.id);
      // Reset the one live conversation this check started, so the next check opens on an empty panel.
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
