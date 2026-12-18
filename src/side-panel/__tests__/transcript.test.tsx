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
it('keeps one live status inside Think and the streaming answer outside', () => {
  const html = renderToStaticMarkup(
    <Transcript entries={entries} streaming={{ id: 'c', text: '**delta**' }} live={{ waiting: true }} />,
  );
  expect(html.match(/data-role="run-status"/g)).toHaveLength(1);
  expect(html).toMatch(/Waiting for you.*<\/details>.*second.*<strong>delta<\/strong>/s);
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
