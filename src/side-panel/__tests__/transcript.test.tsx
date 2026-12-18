import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Transcript } from '../Transcript';
import type { DisplayEntry, ToolRow } from '@src/ui/protocol';

const at = '2026-12-17T00:00:00Z';
const done = (status: ToolRow['status']): ToolRow => ({ tool: 'done', status, toolCallId: status, args: {} });
const entries: DisplayEntry[] = [
  { kind: 'user', id: 'u', text: 'start', opened: true, at },
  { kind: 'assistant', id: 'a', text: 'first', at, tools: [done('done')] },
  { kind: 'assistant', id: 'b', text: 'second', at, tools: [done('failed'), done('skipped')] },
];
it('keeps replies and visible steps in order with one opened row and no summary', () => {
  const html = renderToStaticMarkup(<Transcript entries={entries} streaming={null} />);
  expect(html).toMatch(/Looked at the page.*first.*second.*Finished.*Finished/s);
  expect(html.match(/Looked at the page/g)).toHaveLength(1);
  expect(html.match(/aria-expanded=/g)).toHaveLength(3);
  expect(html.match(/data-role="assistant"/g)).toHaveLength(2);
  expect(html).not.toMatch(/Worked for|run-status/);
});
it('keeps one live status after the streaming answer', () => {
  const html = renderToStaticMarkup(
    <Transcript entries={entries} streaming={{ id: 'c', text: '**delta**' }} live={{ waiting: true }} />,
  );
  expect(html.match(/data-role="run-status"/g)).toHaveLength(1);
  expect(html).toMatch(/second.*<strong>delta<\/strong>.*Waiting for you/s);
});

it('shows each reply’s reasoning in its own box between the steps, open for a finished run', () => {
  const click = (id: string, intent: string): ToolRow => ({
    tool: 'click',
    status: 'done',
    toolCallId: id,
    args: { intent },
  });
  const html = renderToStaticMarkup(
    <Transcript
      entries={[
        { kind: 'user', id: 'u', text: 'go', opened: true, at },
        { kind: 'assistant', id: 'a1', text: '', reasoning: 'First reason', at, tools: [click('c1', 'First step')] },
        { kind: 'assistant', id: 'a2', text: '', reasoning: 'Between clicks', at, tools: [click('c2', 'Second step')] },
        { kind: 'assistant', id: 'a3', text: 'Answer', at, tools: [] },
      ]}
      streaming={null}
    />,
  );
  expect(html.match(/<details\b/g)).toHaveLength(2);
  expect(html.match(/<details[^>]*\bopen\b/g)).toHaveLength(2);
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  expect(plain).toMatch(/Looked at the page Think First reason.*First step Think Between clicks.*Second step.*Answer/s);
  expect(plain.indexOf('First reason')).toBeLessThan(plain.indexOf('First step'));
  expect(plain.indexOf('First step')).toBeLessThan(plain.indexOf('Between clicks'));
  expect(plain.indexOf('Between clicks')).toBeLessThan(plain.indexOf('Second step'));
  expect(plain.indexOf('Second step')).toBeLessThan(plain.indexOf('Answer'));
});

it('marks an intermediate reply with a brain icon and keeps copy and time for the final answer only', () => {
  const html = renderToStaticMarkup(
    <Transcript
      entries={[
        { kind: 'user', id: 'u', text: 'go', at },
        {
          kind: 'assistant',
          id: 'a1',
          text: 'I will click it.',
          at,
          tools: [{ tool: 'click', status: 'done', toolCallId: 'c1', args: {} }],
        },
        { kind: 'assistant', id: 'a2', text: 'All done.', at, tools: [] },
      ]}
      streaming={null}
    />,
  );
  expect(html.match(/data-role="intermediate"/g)).toHaveLength(1);
  expect(html.match(/aria-label="Copy"/g)).toHaveLength(1);
  expect(html.match(/<time\b/g)).toHaveLength(1);
  expect(html.indexOf('I will click it.')).toBeLessThan(html.indexOf('All done.'));
  expect(html.indexOf('All done.')).toBeLessThan(html.indexOf('aria-label="Copy"'));
});

it('shows reasoning streaming between the steps, open while it arrives', () => {
  const html = renderToStaticMarkup(
    <Transcript
      entries={[
        { kind: 'user', id: 'u', text: 'go', at },
        {
          kind: 'assistant',
          id: 'a1',
          text: '',
          at,
          tools: [{ tool: 'click', status: 'done', toolCallId: 'c1', args: { intent: 'First click' } }],
        },
      ]}
      streaming={{ id: 's', text: '', reasoning: 'Looking at the result' }}
      live={{ waiting: false }}
    />,
  );
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  expect(plain).toMatch(/First click.*Looking at the result/s);
  expect(html).toMatch(/<details[^>]*\bopen\b/);
  expect(html.match(/data-role="run-status"/g)).toHaveLength(1);
  expect(plain).toContain('Thinking…');
});

it('keeps initial observation, streamed updates and executed steps in chronological order', () => {
  const user = entries[0];
  const stream = { id: 'step', text: 'Checking prices' };
  const before = renderToStaticMarkup(<Transcript entries={[user]} streaming={stream} />);
  expect(before).toMatch(/Looked at the page.*Checking prices/s);
  const after = renderToStaticMarkup(
    <Transcript
      entries={[
        user,
        { kind: 'assistant', ...stream, at, tools: [{ tool: 'read', status: 'done', toolCallId: 'read', args: {} }] },
      ]}
      streaming={{ id: 'next', text: 'Found three prices' }}
    />,
  );
  expect(after).toMatch(/Looked at the page.*Checking prices.*Read the page.*Found three prices/s);
  expect(after.match(/Checking prices/g)).toHaveLength(1);
});
