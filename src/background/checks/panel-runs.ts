// The panel for runs: the activity block in plain language with its tags, the line under an answer (Copy and its time),
// Edit and Restart from here as new branches, Retry after an error, and the Settings pages for Agent and Permissions.
import { DEFAULT_SETTINGS, settingsStorage, siteRulesStorage } from '@src/store/settings';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  for (let i = 0; i < 60; i++) {
    const v = await read();
    if (ok(v)) return v;
    await sleep(150);
  }
  throw new Error(`${what}: ${JSON.stringify(await read())}`);
}

const options = (op: string, extra: Record<string, unknown> = {}) =>
  chrome.runtime.sendMessage({ nbTest: 'options', op, ...extra }) as Promise<{ ok: boolean; body?: string }>;

defineCheck({
  name: 'panel-runs',
  title: 'The panel for runs',
  description: 'Activity rows, the answer line, Edit, Restart from here, Retry, Settings → General and Permissions.',
  async run() {
    await seedFixtureModel();
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/g-writes.html`, active: false });
    await waitForLoad(page.id!);
    const win = await chrome.windows.create({
      url: chrome.runtime.getURL('/sidepanel.html#tab=' + page.id),
      width: 475,
      height: 760,
      focused: true,
    });
    const view = win?.tabs?.[0];
    if (!view?.id || !win?.id) throw new Error('Could not open the panel test window');
    await chrome.windows.update(win.id, { width: 475, height: 760 });
    await waitForLoad(view.id!);
    await sleep(600);
    const id = page.id!;
    const read = () => panel(id, 'read');
    const report: Record<string, unknown> = {};
    await siteRulesStorage.set({});
    try {
      // 1. Activity: a write allowed on the card, a navigate the agent wrote, and the run's answer.
      await scriptReplies([
        {
          text: 'I found the send button.',
          toolCalls: [
            { name: 'click', input: { target: { role: 'button', name: 'Send' }, intent: 'Send the reply to Dana' } },
          ],
        },
        {
          text: 'Opening the text page next.',
          toolCalls: [{ name: 'navigate', input: { url: `${FIXTURE_ORIGIN}/c-text.html` } }],
        },
        { text: 'Checking the new page.', toolCalls: [{ name: 'snapshot', input: {} }] },
        { toolCalls: [{ name: 'read', input: {} }] },
        { toolCalls: [{ name: 'find', input: { role: 'button' } }] },
        { toolCalls: [{ name: 'done', input: { outcome: 'success', summary: 'Sent it and opened the text page.' } }] },
      ]);
      await panel(id, 'type-send', { text: 'Send the reply' });
      await until(
        async () => (await read()).body,
        b => b.includes('Send this?'),
        'write card',
      );
      const progress = (await read()).transcript;
      if (!progress.includes('I found the send button.') || progress.includes('Opening the text page next.'))
        throw new Error('Progress during confirmation was out of order');
      await panel(id, 'click', { label: 'Allow' });
      await waitForText(id, 'Sent it and opened the text page.');
      await until(
        async () => (await read()).status,
        s => s === 'Done',
        'done 1',
      );
      const activity = (await read()).transcript;
      if (
        /Worked for /.test(activity) ||
        !/I found the send button.*Clicked.*Opening the text page next.*Went to.*Checking the new page.*Looked at the page.*Sent it and opened/s.test(
          activity,
        )
      )
        throw new Error('Unexpected step order');
      await chrome.tabs.update(view.id!, { active: true });
      const initial = await settingsStorage.get();
      try {
        await settingsStorage.set({ ...initial, theme: 'light' });
        await sleep(350);
        report.lightImage = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
        await settingsStorage.set({ ...initial, theme: 'dark' });
        await sleep(350);
        report.progressImage = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
      } finally {
        await settingsStorage.set(initial);
      }
      report.activity = activity.split('\n').filter(l => /Clicked|Went to|allowed|written/.test(l));
      if (!/Clicked .*Send/.test(activity) || !/submit · allowed by you/.test(activity) || !/Went to /.test(activity)) {
        throw new Error(`activity:\n${activity}`);
      }
      if (!/Address written by the agent/.test(activity))
        throw new Error('navigate not marked as written by the agent');
      // Under the answer: Copy and its time, and no message info.
      const answered = await read();
      report.answerLine = answered.buttons?.includes('Copy') && /\bnow\b|minute/.test(answered.transcript);
      if (!report.answerLine || /tokens ·/.test(answered.transcript))
        throw new Error(`answer line:\n${answered.transcript}`);

      // 2. Restart from here: the same question answered again, as a new branch.
      await scriptReplies([{ text: 'A restarted answer.' }]);
      await panel(id, 'click', { label: 'Restart from here' });
      const restarted = await waitForText(id, 'A restarted answer.');
      report.restarted = !restarted.transcript.includes('Sent it and opened');
      await until(
        async () => (await read()).status,
        s => s === 'Done',
        'done 2',
      );

      // 3. Edit: the question changed; the answer follows the edited text.
      await scriptReplies([{ text: 'Answer to the edited question.' }]);
      await panel(id, 'click', { label: 'Edit' });
      await sleep(100);
      await panel(id, 'fill', { label: 'Edit', text: 'An edited question', submit: true });
      const edited = await waitForText(id, 'Answer to the edited question.');
      report.edited = edited.transcript.includes('An edited question') && !edited.transcript.includes('Send the reply');
      const requests = (await (await fetch(FIXTURE_ORIGIN + '/__llm/requests')).json()) as unknown[];
      report.editedSent = JSON.stringify(requests.at(-1)).includes('An edited question');
      await until(
        async () => (await read()).status,
        s => s === 'Done',
        'done 3',
      );

      // 4. Retry after an error.
      await scriptReplies([{ status: 400, error: 'Bad request from the fixture' }, { text: 'Worked on retry.' }]);
      await panel(id, 'type-send', { text: 'Try this' });
      await until(
        async () => (await read()).transcript,
        b => b.includes('Retry'),
        'retry button',
      );
      await panel(id, 'click', { label: 'Retry' });
      await waitForText(id, 'Worked on retry.');
      report.retried = true;
      report.panelImage = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });

      // 5. Settings → General: the keyboard shortcut and the turn cap. Settings → Permissions: a site added by hand.
      const before = await settingsStorage.get();
      const opts = await chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#general'), active: true });
      await waitForLoad(opts.id!);
      await sleep(800);
      const generalPage = (await options('read')).body ?? '';
      report.generalPage =
        /Open side panel/.test(generalPage) && /Maximum turns/.test(generalPage) && !/tokens/.test(generalPage);
      if (!report.generalPage) throw new Error(`general page:\n${generalPage}`);
      await options('fill', { label: 'Maximum turns', text: '42' });
      await sleep(300);
      report.turnCap = (await settingsStorage.get()).turnCap === 42;
      report.generalImage = await chrome.tabs.captureVisibleTab(opts.windowId, { format: 'png' });
      await options('click', { label: 'Permissions' });
      await sleep(300);
      await options('fill', { label: 'Add a site', text: 'https://www.Example.com/path', submit: true });
      await sleep(300);
      const rules = await siteRulesStorage.get();
      report.siteAdded = rules['example.com']?.rule === 'allow';
      await options('select', { label: 'Rule for example.com', value: 'block' });
      await sleep(300);
      report.siteBlocked = (await siteRulesStorage.get())['example.com']?.rule === 'block';
      report.permissionsImage = await chrome.tabs.captureVisibleTab(opts.windowId, { format: 'png' });
      await settingsStorage.set({ ...DEFAULT_SETTINGS, ...before });
      await chrome.tabs.remove(opts.id!).catch(() => undefined);
      const failed = Object.entries(report).filter(([, v]) => v === false);
      if (failed.length) throw new Error(`failed: ${JSON.stringify(report)}`);
      return report;
    } finally {
      await siteRulesStorage.set({});
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
  },
});

defineCheck({
  name: 'panel-questions',
  title: 'Questions and Auto approve',
  description: 'Answer requests using the keyboard and custom text, and switch Auto twice.',
  async run() {
    await seedFixtureModel();
    const previous = await settingsStorage.get();
    await settingsStorage.set({ ...previous, autoNoticeShown: false });
    const page = await chrome.tabs.create({ url: FIXTURE_ORIGIN + '/c-text.html', active: false });
    const id = page.id!;
    await waitForLoad(id);
    const view = await chrome.tabs.create({ url: chrome.runtime.getURL('/sidepanel.html#tab=' + id), active: true });
    try {
      await waitForLoad(view.id!);
      await sleep(600);
      const read = () => panel(id, 'read');
      const click = async (label: string) => {
        if (!(await panel(id, 'click', { label })).ok) throw new Error('Missing button ' + label);
      };
      const toggle = async (on: boolean) => {
        if (!(await panel(id, 'narrow-toolbar')).ok) throw new Error('Auto and mic must fit together');
        const prefix = 'Auto approve ' + (on ? 'off' : 'on');
        const label = (await read()).buttons?.find(v => v.startsWith(prefix));
        if (!label) throw new Error('Missing ' + prefix);
        await click(label);
        await until(read, v => !!v.buttons?.some(b => b.startsWith('Auto approve ' + (on ? 'on' : 'off'))), 'mode');
      };
      await toggle(true);
      await click('Got it');
      await until(
        () => settingsStorage.get(),
        s => s.autoNoticeShown,
        'dismiss',
      );
      await toggle(false);
      const options = [{ label: 'Red' }, { label: 'Sky  Blue', description: 'Sky' }, { label: 'Green' }];
      const cases = [
        { name: 'single', args: { options }, expected: 'answer: Sky  Blue' },
        { name: 'multiple', args: { options, multiple: true }, expected: 'answer: Red, Sky  Blue' },
        { name: 'custom', args: { options }, expected: 'answer: Violet' },
        { name: 'plain', args: {}, expected: 'answer: Indigo' },
        { name: 'skip', args: { options }, expected: 'USER_DECLINED' },
        { name: 'takeover', args: { options, kind: 'takeover' }, expected: 'the user continued' },
      ];
      for (const { name, args, expected } of cases) {
        const message = 'Pick a colour for ' + name;
        await scriptReplies([
          { toolCalls: [{ name: 'ask_user', input: { kind: 'input', message: '**' + message + '**', ...args } }] },
          { text: 'Finished ' + name },
        ]);
        await panel(id, 'type-send', { text: 'Question ' + name });
        await until(read, v => v.body.includes(message), name);
        if (name === 'takeover') await click('Done');
        else if (name === 'custom' || name === 'plain') {
          if (name === 'custom') await click('Red');
          await panel(id, 'fill', {
            label: 'Your answer',
            text: name === 'custom' ? 'Violet' : 'Indigo',
            submit: true,
          });
        } else {
          if (name === 'single') {
            await toggle(true);
            if ((await read()).body.includes('Got it')) throw new Error('Repeated Auto notice');
            await toggle(false);
          }
          await panel(id, 'focus-answer');
          const keys =
            name === 'skip'
              ? ['Escape']
              : name === 'multiple'
                ? ['ArrowDown', ' ', 'ArrowDown', ' ', 'Enter']
                : ['ArrowUp', 'ArrowUp', 'Enter', 'Enter'];
          for (const key of keys) await panel(id, 'key', { key });
        }
        await waitForText(id, 'Finished ' + name);
        const requests = (await (await fetch(FIXTURE_ORIGIN + '/__llm/requests')).json()) as {
          messages: { role: string; content: unknown }[];
        }[];
        const last = JSON.stringify(requests.at(-1)?.messages.findLast(m => m.role === 'tool')?.content ?? '');
        if (!last.includes(expected)) throw new Error('Unexpected tool result for ' + name);
        await until(read, v => v.status === 'Done', name + ' done');
      }
      return { questions: cases.length, auto: true };
    } finally {
      await chrome.tabs.remove([view.id!, id]);
      await settingsStorage.set(previous);
    }
  },
});
