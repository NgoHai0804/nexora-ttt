import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { elapsed, phaseOf, StepList } from '../Activity';
import { Transcript } from '../Transcript';
import type { DisplayEntry, ToolRow } from '@src/ui/protocol';

const row = (status: ToolRow['status']): ToolRow => ({ toolCallId: status, tool: 'click', args: {}, status });
const user = (id: string, at: string): DisplayEntry => ({ kind: 'user', id, text: 'Hi', at });
const reply = (id: string, at: string, extra: Partial<Extract<DisplayEntry, { kind: 'assistant' }>> = {}) =>
  ({ kind: 'assistant', id, text: '', at, tools: [], ...extra }) as DisplayEntry;
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

afterEach(() => vi.useRealTimers());

describe('activity status line', () => {
  it('shows the called tool icon across statuses and distinguishes the common page actions', () => {
    const icon = (tool: string, status: ToolRow['status'] = 'done', args = {}) => {
      const html = renderToStaticMarkup(<StepList rows={[{ ...row(status), tool, args }]} />);
      const svg = html.match(/<svg\b[\s\S]*?<\/svg>/)?.[0];
      expect(svg).toBeDefined();
      return svg;
    };
    const tools = ['snapshot', 'click', 'script', 'fill_form', 'navigate'];
    expect(new Set(tools.map(tool => icon(tool))).size).toBe(tools.length);
    expect(icon('click', 'failed')).toBe(icon('click'));
    expect(icon('opened')).toBe(icon('snapshot'));
    expect(icon('navigate', 'done', { action: 'reload' })).not.toBe(icon('navigate'));
  });

  it('formats the elapsed time', () => {
    expect(elapsed(4_900)).toBe('4s');
    expect(elapsed(125_000)).toBe('2m 5s');
    expect(elapsed(3_780_000)).toBe('1h 3m');
    expect(elapsed(-50)).toBe('0s');
  });

  it('is Working while a tool runs, Waiting for you on a card, and Thinking otherwise', () => {
    expect(phaseOf([row('done'), row('running')], false)).toBe('working');
    expect(phaseOf([row('running'), row('waiting')], false)).toBe('waiting');
    expect(phaseOf([row('done')], true)).toBe('waiting');
    expect(phaseOf([row('done')], false)).toBe('thinking');
  });

  it('a finished run keeps expandable steps without a summary', () => {
    const html = renderToStaticMarkup(
      <Transcript
        entries={[
          user('u', '2026-10-08T10:00:00.000Z'),
          reply('a1', '2026-10-08T10:00:05.000Z', { runStartedAt: '2026-10-08T10:00:01.000Z', tools: [row('done')] }),
          reply('a2', '2026-10-08T10:01:13.000Z', { runStartedAt: '2026-10-08T10:00:01.000Z', text: 'Done.' }),
        ]}
        streaming={null}
      />,
    );
    expect(text(html)).not.toContain('Worked for');
    expect(html).toContain('aria-expanded="false"');
  });

  it('an empty reply has no visible step', () => {
    const html = renderToStaticMarkup(
      <Transcript
        entries={[user('u', '2026-10-08T10:00:00.000Z'), reply('a', '2026-10-08T10:00:09.000Z', { durationMs: 3000 })]}
        streaming={null}
      />,
    );
    expect(text(html)).not.toContain('Worked for');
    expect(html).not.toContain('aria-expanded');
  });

  it('groups successive tool calls in one collapsed panel and keeps the answer outside', () => {
    const at = '2026-10-08T10:00:00.000Z';
    const html = renderToStaticMarkup(
      <Transcript
        entries={[
          user('u', at),
          reply('a', at, { tools: [{ ...row('done'), args: { intent: 'Check the order status' } }] }),
          reply('b', at, { tools: [{ ...row('running'), tool: 'read' }] }),
          reply('c', at, { text: 'Order found.' }),
        ]}
        streaming={null}
      />,
    );
    expect(html.match(/<details\b/g)).toHaveLength(1);
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
    const [panel, answer] = html.split('</details>');
    expect(text(panel!)).toContain('Agent steps (2)');
    expect(text(panel!)).toContain('Check the order status');
    expect(text(answer!)).toContain('Order found.');
  });

  it('a working run shows its phase and the time since it began, with expandable rows', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-08T10:00:20.000Z'));
    const entries = [
      user('u', '2026-10-08T10:00:00.000Z'),
      reply('a', '2026-10-08T10:00:05.000Z', { runStartedAt: '2026-10-08T10:00:01.000Z', tools: [row('running')] }),
    ];
    const html = renderToStaticMarkup(<Transcript entries={entries} streaming={null} live={{ waiting: false }} />);
    expect(text(html)).toContain('Working… 19s');
    expect(text(html)).not.toContain('Worked for');
    expect(html).toContain('aria-expanded="false"');
  });

  it('before the first reply the line stands alone, and a message sent during the run starts its own time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-08T10:00:30.000Z'));
    const entries = [
      user('u1', '2026-10-08T10:00:00.000Z'),
      reply('a', '2026-10-08T10:00:05.000Z', { runStartedAt: '2026-10-08T10:00:01.000Z', tools: [row('done')] }),
      user('u2', '2026-10-08T10:00:26.000Z'),
    ];
    const html = renderToStaticMarkup(
      <Transcript
        entries={entries}
        streaming={{ id: 'next', text: '' }}
        live={{ startedAt: '2026-10-08T10:00:01.000Z', waiting: false }}
      />,
    );
    expect(text(html)).not.toContain('Worked for');
    expect(text(html)).toContain('Thinking… 4s');
  });

  it('a message a skill ran shows its name as a chip, with the words typed alongside it', () => {
    const html = renderToStaticMarkup(
      <Transcript
        entries={[{ kind: 'user', id: 'u', text: 'Use the form.', skill: 'panel-run', at: '2026-10-08T10:00:00.000Z' }]}
        streaming={null}
      />,
    );
    expect(text(html)).toContain('/panel-run');
    expect(text(html)).toContain('Use the form.');
    expect(html).toContain('rounded-full border border-nb-border');
  });

  it('no block of a working run shows its answer line, also one a saved file split off', () => {
    const entries: DisplayEntry[] = [
      user('u', '2026-10-08T10:00:00.000Z'),
      reply('a1', '2026-10-08T10:00:05.000Z', { text: 'Saving the report.' }),
      { kind: 'download', id: 'd', name: 'report.md', downloadId: 1, bytes: 10, at: '2026-10-08T10:00:06.000Z' },
      reply('a2', '2026-10-08T10:00:08.000Z', { text: 'Still working.' }),
    ];
    const lines = (live?: { waiting: boolean }) =>
      renderToStaticMarkup(<Transcript entries={entries} streaming={null} live={live} />).match(
        /data-role="assistant"[\s\S]*?aria-label="Copy"/g,
      )?.length ?? 0;
    expect(lines({ waiting: false })).toBe(0);
    expect(lines()).toBe(2);
  });
});
