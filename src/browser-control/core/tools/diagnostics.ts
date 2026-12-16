// The read-only diagnostics tools: console, network, resource. They read buffers filled from CDP events and, for a
// body or a resource's content, ask CDP. Nothing here changes the page.
import { LayerError } from '../../protocol/errors';
import type { ConsoleArgs, NetworkArgs, ResourceArgs } from '../../protocol/schemas';
import type {
  ConsoleData,
  NetworkBodyData,
  NetworkData,
  NetworkEntryData,
  ResourceContentData,
  ResourceEntryData,
  ResourceTreeData,
} from '../../protocol/results';
import type { ToolContext, ToolOutcome } from '../controller';
import { quote } from '../text';
import type { NetworkEntry } from '../perception/diagnostics';

const DEFAULT_LIMIT = 50;
const DEFAULT_MAX_CHARS = 20_000;
const MAX_RESOURCES = 200;

/** The tab's address, for the untrusted-content boundary's site label. Best effort. */
async function siteOfTab(ctx: ToolContext): Promise<string | undefined> {
  return (await ctx.controller.host.tabs.get(ctx.tab().tabId))?.url;
}

/** The page-derived lines of a result all sit inside the content boundary; the session adds it. */
function entryLine(entry: NetworkEntryData): string {
  const parts = [
    entry.status !== undefined ? String(entry.status) : 'pending',
    entry.method,
    entry.url,
    entry.type,
  ].filter(Boolean);
  if (entry.mimeType) parts.push(entry.mimeType);
  if (entry.failed) parts.push(`failed${entry.errorText ? ` (${entry.errorText})` : ''}`);
  else if (!entry.finished && entry.status !== undefined) parts.push('(in progress)');
  // The id lets the agent ask for this request's body (view "body"); it is the only way the model learns it.
  parts.push(`#${entry.requestId}`);
  return parts.join(' · ');
}

function toNetworkData(entry: NetworkEntry): NetworkEntryData {
  return {
    requestId: entry.requestId,
    method: entry.method,
    url: entry.displayUrl,
    type: entry.type,
    status: entry.status,
    statusText: entry.statusText,
    mimeType: entry.mimeType,
    at: entry.at,
    finished: entry.finished,
    failed: entry.failed,
    errorText: entry.errorText,
    requestHeaders: entry.requestHeaders,
    responseHeaders: entry.responseHeaders,
  };
}

export async function readConsole(ctx: ToolContext, args: ConsoleArgs): Promise<ToolOutcome<ConsoleData>> {
  await ctx.attach();
  const { entries, hidden } = ctx.tab().diagnostics.consoleEntries({
    levels: args.levels,
    since: args.since,
    limit: args.limit ?? DEFAULT_LIMIT,
  });
  const data: ConsoleData = {
    entries: entries.map(e => ({ level: e.level, text: e.text, at: e.at, url: e.url, line: e.line })),
    hidden,
  };
  const rendered = entries.map(e => {
    const where = e.url ? ` (${e.url}${e.line !== undefined ? `:${e.line}` : ''})` : '';
    return `${e.level}: ${e.text}${where}`;
  });
  const notices = hidden ? [`… ${hidden} earlier message${hidden === 1 ? '' : 's'}; raise limit or filter.`] : [];
  if (!entries.length) notices.push('No console messages have been seen on this tab since it was attached.');
  return {
    data,
    lines: [`console · tab ${ctx.tab().tabId} · ${entries.length} message${entries.length === 1 ? '' : 's'}`],
    pageText: rendered.length ? rendered.join('\n') : undefined,
    notices,
    sourceSite: await siteOfTab(ctx),
  };
}

export async function network(
  ctx: ToolContext,
  args: NetworkArgs,
): Promise<ToolOutcome<NetworkData | NetworkBodyData>> {
  const attachment = await ctx.attach();
  const tab = ctx.tab();
  const site = await siteOfTab(ctx);
  if (args.view === 'body') {
    if (!args.requestId) throw new LayerError('INVALID_ARGUMENT', 'network view "body" needs requestId');
    const entry = tab.diagnostics.find(args.requestId);
    if (!entry) {
      throw new LayerError(
        'NO_MATCH',
        `No request ${quote(args.requestId)} has been seen on this tab since it was attached. Use view "list" first.`,
      );
    }
    const maxChars = args.maxChars ?? DEFAULT_MAX_CHARS;
    let body: { body: string; base64Encoded: boolean };
    try {
      body = await attachment.cdp.send<{ body: string; base64Encoded: boolean }>(
        entry.sessionId,
        'Network.getResponseBody',
        { requestId: args.requestId },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new LayerError(
        'CAPTURE_FAILED',
        `The body of ${quote(entry.displayUrl)} is no longer available (it may have been discarded, or the request has no body): ${quote(message)}`,
        {
          hint: 'That request\'s body cannot be read now; use view "list" to see other requests, or take a fresh action.',
        },
      );
    }
    if (body.base64Encoded) {
      throw new LayerError(
        'CAPTURE_FAILED',
        `The body of ${quote(entry.displayUrl)} is binary (base64) and is not shown.`,
        { hint: 'Only text response bodies are returned. Take a snapshot or read the page instead.' },
      );
    }
    const truncated = body.body.length > maxChars;
    const content = truncated ? body.body.slice(0, maxChars) : body.body;
    const headerLines = [
      ...Object.entries(entry.requestHeaders ?? {}).map(([n, v]) => `request header ${n}: ${v}`),
      ...Object.entries(entry.responseHeaders ?? {}).map(([n, v]) => `response header ${n}: ${v}`),
    ];
    const data: NetworkBodyData = {
      requestId: entry.requestId,
      url: entry.displayUrl,
      mimeType: entry.mimeType ?? '',
      content,
      truncated,
    };
    const notices = truncated ? [`… the body was cut to ${maxChars} characters.`] : [];
    return {
      data,
      lines: [`network body · tab ${tab.tabId} · ${entry.requestId}`],
      pageText: [entryLine(toNetworkData(entry)), ...headerLines, '', content].join('\n'),
      notices,
      sourceSite: site,
    };
  }
  const { entries, hidden } = tab.diagnostics.networkEntries({
    filter: args.filter,
    resourceType: args.resourceType,
    status: args.status,
    since: args.since,
    limit: args.limit ?? DEFAULT_LIMIT,
  });
  const data: NetworkData = { requests: entries.map(toNetworkData), hidden };
  const rendered = entries.map(e => entryLine(toNetworkData(e)));
  const notices = hidden ? [`… ${hidden} earlier request${hidden === 1 ? '' : 's'}; raise limit or filter.`] : [];
  if (!entries.length) notices.push('No requests have been seen on this tab since it was attached.');
  return {
    data,
    lines: [`network · tab ${tab.tabId} · ${entries.length} request${entries.length === 1 ? '' : 's'}`],
    pageText: rendered.length ? rendered.join('\n') : undefined,
    notices,
    sourceSite: site,
  };
}

interface ResourceFrameTree {
  frame: { id: string; url: string; mimeType: string };
  resources: ResourceEntryData[];
  childFrames?: ResourceFrameTree[];
}

/** Flattens the page's resource tree, a frame's resources before its child frames'. The caller applies the limit. */
export function flattenResources(
  tree: ResourceFrameTree,
  out: ResourceEntryData[] = [],
  depth = 0,
): ResourceEntryData[] {
  if (depth > 10) return out;
  for (const r of tree.resources ?? []) out.push({ url: r.url, type: r.type, mimeType: r.mimeType });
  for (const child of tree.childFrames ?? []) flattenResources(child, out, depth + 1);
  return out;
}

export async function resource(
  ctx: ToolContext,
  args: ResourceArgs,
): Promise<ToolOutcome<ResourceTreeData | ResourceContentData>> {
  const attachment = await ctx.attach();
  const tab = ctx.tab();
  const site = await siteOfTab(ctx);
  if (args.action === 'content') {
    if (!args.url) throw new LayerError('INVALID_ARGUMENT', 'resource action "content" needs url');
    const frameId = (await attachment.topology.frames())[0]?.frameId;
    if (!frameId) throw new LayerError('FRAME_DETACHED', 'The page has no main frame to read a resource from.');
    let result: { content: string; base64Encoded: boolean };
    try {
      result = await attachment.cdp.send<{ content: string; base64Encoded: boolean }>(
        undefined,
        'Page.getResourceContent',
        { frameId, url: args.url },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new LayerError('NO_MATCH', `No resource at ${quote(args.url)} could be read: ${quote(message)}`, {
        hint: 'Use action "tree" to see the addresses the page holds, then read one of them.',
      });
    }
    if (result.base64Encoded) {
      throw new LayerError('CAPTURE_FAILED', `The resource at ${quote(args.url)} is binary and is not shown.`, {
        hint: 'Only text resources (HTML, scripts, stylesheets, JSON) are returned.',
      });
    }
    const maxChars = args.maxChars ?? DEFAULT_MAX_CHARS;
    const truncated = result.content.length > maxChars;
    const content = truncated ? result.content.slice(0, maxChars) : result.content;
    const data: ResourceContentData = { url: args.url, mimeType: '', content, truncated };
    const notices = truncated ? [`… the resource was cut to ${maxChars} characters.`] : [];
    return {
      data,
      lines: [`resource content · tab ${tab.tabId} · ${quote(args.url)} · ${content.length} characters`],
      pageText: content,
      notices,
      sourceSite: site,
    };
  }
  const { frameTree } = await attachment.cdp.send<{ frameTree: ResourceFrameTree }>(undefined, 'Page.getResourceTree');
  const all = flattenResources(frameTree);
  const resources = all.slice(0, MAX_RESOURCES);
  const data: ResourceTreeData = { resources, hidden: all.length - resources.length };
  const notices = data.hidden ? [`… ${data.hidden} more resources were left out.`] : [];
  return {
    data,
    lines: [`resource · tab ${tab.tabId} · ${resources.length} resource${resources.length === 1 ? '' : 's'}`],
    pageText: resources.length
      ? resources.map(r => `${r.type} ${r.url}${r.mimeType ? ` · ${r.mimeType}` : ''}`).join('\n')
      : undefined,
    notices,
    sourceSite: site,
  };
}
