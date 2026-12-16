// The read-only diagnostics tools through the controller, as an agent would call them: console, network, resource.
import type {
  ConsoleData,
  NetworkBodyData,
  NetworkData,
  ResourceContentData,
  ResourceTreeData,
} from '@src/browser-control';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { layer } from '../layer';
import { attach } from '../spike-session';
import { defineCheck } from './registry';
import { assert, evaluate, sleep, withTab } from './helpers';

defineCheck({
  name: 'diagnostics',
  title: 'Console, network and resource',
  description:
    "console, network and resource on a fixture that logs, throws and fetches: levels and the content boundary, the exception, request metadata with the query stripped and sensitive headers masked, a response body, and the resource tree and one resource's content.",
  async run() {
    const { session } = await layer();
    const out: Record<string, unknown> = {};

    await withTab(`${FIXTURE_ORIGIN}/diagnostics.html`, async tab => {
      await attach(tab.tabId);
      // The domains are enabled by the attach; the page then logs, throws and fetches.
      await evaluate(tab.tabId, undefined, "document.getElementById('more').click()");
      await sleep(800);

      const consoleResult = await session.call('console', {});
      assert(consoleResult.ok, `console: ${consoleResult.text}`);
      assert(consoleResult.text.includes('diagnostics-error-marker'), `console error marker: ${consoleResult.text}`);
      assert(consoleResult.text.includes('diagnostics-log-marker'), `console log marker: ${consoleResult.text}`);
      assert(/<<<page-content [0-9a-f]{12}/.test(consoleResult.text), 'console text sits inside the boundary');
      const exceptions = await session.call('console', { levels: ['exception'] });
      assert((exceptions.data as ConsoleData).entries.length >= 1, `exception entry: ${exceptions.text}`);
      out.console = consoleResult.text.slice(0, 800);

      const list = await session.call('network', {});
      assert(list.ok, `network: ${list.text}`);
      const requests = (list.data as NetworkData).requests;
      const dataRequest = requests.find(r => r.url.includes('/diagnostics-data.json'));
      const missingRequest = requests.find(r => r.url.endsWith('/missing.json'));
      assert(dataRequest?.status === 200, `network 200: ${list.text}`);
      assert(missingRequest?.status === 404, `network 404: ${list.text}`);
      assert(list.text.includes('/diagnostics-data.json?…'), `query stripped: ${list.text}`);
      assert(!list.text.includes('token=abc'), `query value must not leak: ${list.text}`);
      // A filter must not be able to test the hidden query (a value its owner put there, not the page's to reveal).
      const probe = await session.call('network', { filter: 'token=abc' });
      assert((probe.data as NetworkData).requests.length === 0, `the filter reaches the hidden query: ${probe.text}`);
      out.network = list.text.slice(0, 800);

      // The id the body view needs must be in the text the model is given, not only in the structured data.
      const id = /#([^\s]+)/.exec(list.text)?.[1];
      assert(id, `the request id is in the text: ${list.text}`);
      const body = await session.call('network', { view: 'body', requestId: id });
      assert(body.ok, `body: ${body.text}`);
      assert((body.data as NetworkBodyData).content.includes('"ok"'), `body content: ${body.text}`);
      out.body = (body.data as NetworkBodyData).content.slice(0, 200);

      const tree = await session.call('resource', { action: 'tree' });
      assert(tree.ok, `resource tree: ${tree.text}`);
      assert(
        (tree.data as ResourceTreeData).resources.some(r => r.url.endsWith('diagnostics-script.js')),
        `resource tree holds the script: ${tree.text}`,
      );
      const content = await session.call('resource', {
        action: 'content',
        url: `${FIXTURE_ORIGIN}/diagnostics-script.js`,
      });
      assert(content.ok, `resource content: ${content.text}`);
      assert(
        (content.data as ResourceContentData).content.includes('diagnostics-log-marker'),
        `resource content holds the source: ${content.text}`,
      );
      out.resource = tree.text.slice(0, 400);
    });
    return out;
  },
});
