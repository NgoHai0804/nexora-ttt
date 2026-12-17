// `script` (capability "eval"): page JavaScript the agent supplies, run through CDP Runtime on the target frame's
// session. It asks the user on a card in every mode unless the host's write policy allows the run (Auto mode, or a
// site set to Allow), and no approval is ever remembered. The value a script returns is serialized inside the page
// into bounded JSON; what cannot be serialized is named, not guessed. Runtime stops a script at the time limit given
// with the evaluation; Stop ends the layer's wait and detaches.
import { LayerError } from '../../protocol/errors';
import type { ScriptArgs } from '../../protocol/schemas';
import type { ActionReceipt, ScriptData, ScriptWorld } from '../../protocol/results';
import { checkCancelled } from '../controller';
import type { ToolContext, ToolOutcome } from '../controller';
import type { FrameRecord, TabAttachment } from '../ports';
import { lookupRef } from '../refs';
import { confirmScript } from '../interaction/gate';
import { quote, requestUrl } from '../text';
import { siteOf } from '../site';
import { hasInvisibleCode } from './script-code';
import { SERIALIZER_SOURCE, boundException, isTerminated, scriptExceptionOf, scriptValueOf } from './script-result';
import type { ExceptionDetailsLike, RemoteObjectLike, SerializedScriptValue } from './script-result';

const DEFAULT_TIMEOUT_MS = 5_000;
const DEFAULT_MAX_CHARS = 20_000;
/** Sent to the serializer: enough for ordinary app state, bounded for anything else. */
const MAX_DEPTH = 6;
const MAX_NODES = 5_000;
/** After Runtime's own timeout, the command must still answer within this. */
const COMMAND_GRACE_MS = 3_000;

interface EvaluateResult {
  result: RemoteObjectLike;
  exceptionDetails?: ExceptionDetailsLike;
}

interface CallResult {
  result: RemoteObjectLike & { value?: SerializedScriptValue };
  exceptionDetails?: ExceptionDetailsLike;
}

interface TargetFrame {
  attachment: TabAttachment;
  frame: FrameRecord;
  /** For the card and the receipt. */
  description: string;
}

let scriptWorld = 1;

/** The target frame: the main frame, or the frame of the ref the latest observation gave. */
async function resolveFrame(ctx: ToolContext, ref: string | undefined, tabUrl: string): Promise<TargetFrame> {
  const attachment = await ctx.attach();
  const frames = await attachment.topology.frames();
  const main = frames[0];
  if (!main) throw new LayerError('FRAME_DETACHED', 'The tab has no frame to run a script in.');
  if (!ref) return { attachment, frame: main, description: 'the main frame' };
  // A ref is a frame selector here, but it is still a ref: the session must have been shown it, and it must still be in
  // its document. That is exactly what `lookupRef` enforces for every element tool.
  ctx.controller.registry.reconcile(ctx.tab().tabId, frames);
  const record = lookupRef(ctx.controller.registry, ctx.session.known, ref, ctx.tab().tabId);
  const frame = frames.find(f => f.frameId === record.frameId);
  if (!frame) throw new LayerError('FRAME_DETACHED', `The frame that held ref ${ref} is gone.`);
  if (!record.loaderId || !frame.loaderId || frame.loaderId !== record.loaderId) {
    throw new LayerError('STALE_DOCUMENT', `The frame that held ref ${ref} has loaded a new document.`);
  }
  return {
    attachment,
    frame,
    description: frame.url ? `the frame at ${quote(requestUrl(frame.url, tabUrl))}` : 'a frame with no address',
  };
}

/** Whether the frame's document is still the one the user was asked about. */
async function revalidate(target: TargetFrame): Promise<FrameRecord> {
  const frames = await target.attachment.topology.frames();
  const frame = frames.find(f => f.frameId === target.frame.frameId);
  if (!frame) throw new LayerError('FRAME_DETACHED', `The target frame is gone.`);
  if (!frame.loaderId || !target.frame.loaderId) {
    throw new LayerError('FRAME_DETACHED', `The target frame's document could not be confirmed. No script was run.`);
  }
  if (frame.loaderId !== target.frame.loaderId) {
    throw new LayerError(
      'TARGET_CHANGED',
      `The target frame loaded a new document while the user decided. No script was run.`,
    );
  }
  return frame;
}

/** The document the user approved is still the one loaded, immediately before the code is sent. */
async function assertSameDocument(attachment: TabAttachment, frame: FrameRecord): Promise<void> {
  if (!frame.loaderId) {
    throw new LayerError('FRAME_DETACHED', `The target frame's document could not be confirmed. No script was run.`);
  }
  const fresh = await attachment.topology.frames();
  const current = fresh.find(f => f.frameId === frame.frameId);
  if (!current || !current.loaderId || current.loaderId !== frame.loaderId) {
    throw new LayerError(
      'TARGET_CHANGED',
      `The target frame loaded a new document before the script was sent. No script was run.`,
    );
  }
}

/** The default (main-world) execution context of a frame, learned from Runtime's replay of existing contexts. */
async function mainWorldContext(attachment: TabAttachment, frame: FrameRecord): Promise<number | null> {
  let stop = () => {};
  const found = new Promise<number | null>(resolve => {
    const done = (id: number | null) => {
      clearTimeout(timer);
      stop();
      resolve(id);
    };
    stop = attachment.cdp.on(
      'Runtime.executionContextCreated',
      params => {
        const context = (
          params as {
            context?: { id?: number; auxData?: { frameId?: string; isDefault?: boolean } };
          }
        ).context;
        if (context?.auxData?.frameId !== frame.frameId || !context.auxData.isDefault) return;
        if (typeof context.id === 'number') done(context.id);
      },
      { sessionId: frame.sessionId },
    );
    // References `timer` before its declaration, but the callback runs only after this executor returns.
    const timer = setTimeout(() => done(null), 2_000);
  });
  // Runtime.enable alone is a no-op once Puppeteer has enabled the domain, so it does not replay existing contexts.
  // A disable/enable cycle does; the listener is already in place. The gap is inside one script call, before its code.
  try {
    await attachment.cdp.send(frame.sessionId, 'Runtime.disable', {}, 2_000).catch(() => undefined);
    await attachment.cdp.send(frame.sessionId, 'Runtime.enable', {}, 2_000);
  } catch {
    return found;
  }
  return found;
}

/** The execution context a world runs in: the frame's own world, or a fresh isolated world for this run. */
async function contextFor(
  attachment: TabAttachment,
  frame: FrameRecord,
  world: ScriptWorld,
): Promise<number | undefined> {
  if (world === 'isolated') {
    const { executionContextId } = await attachment.cdp.send<{ executionContextId: number }>(
      frame.sessionId,
      'Page.createIsolatedWorld',
      { frameId: frame.frameId, worldName: `nexora-script-${scriptWorld++}`, grantUniversalAccess: false },
    );
    return executionContextId;
  }
  // The first frame of a CDP session (the root's main frame, or an out-of-process iframe's own frame) evaluates in
  // its main world without a context ID.
  const first = (await attachment.topology.frames()).find(f => f.sessionId === frame.sessionId);
  if (first?.frameId === frame.frameId) return undefined;
  const contextId = await mainWorldContext(attachment, frame);
  if (contextId !== null) return contextId;
  throw new LayerError(
    'FRAME_DETACHED',
    `The main world of the target frame could not be found (its document may be gone).`,
  );
}

/** A CDP failure after the code was sent: a typed result, never a retry. */
function afterSend(error: unknown, delivered: boolean | 'unknown' = true): never {
  if (error instanceof LayerError) throw error;
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof Error && error.name === 'CdpTimeoutError') {
    throw new LayerError('TIMEOUT', `The script did not answer within its time limit (${message}).`, { delivered });
  }
  if (/context|navigat|destroy|detach|target closed/i.test(message)) {
    throw new LayerError(
      'FRAME_DETACHED',
      `The page changed while the script ran (${quote(message)}). What the script did may be partial.`,
      { delivered },
    );
  }
  throw new LayerError('CAPTURE_FAILED', `The script result could not be read: ${quote(message)}`, { delivered });
}

async function evaluate(
  ctx: ToolContext,
  target: TargetFrame,
  frame: FrameRecord,
  args: ScriptArgs,
): Promise<{ response: EvaluateResult | null; timedOut: boolean; ms: number }> {
  const timeoutMs = args.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const { cdp } = target.attachment;
  const start = performance.now();
  let evaluating = true;
  // Chrome's extension debugger client is not trusted for Runtime.terminateExecution. Detaching is the one way to end
  // the layer's wait at once: the page may finish a synchronous script by itself at the evaluate deadline below.
  const stop = () => void target.attachment.close().catch(() => undefined);
  const onAbort = () => {
    if (evaluating) stop();
  };
  ctx.signal?.addEventListener('abort', onAbort);
  try {
    let contextId: number | undefined;
    try {
      contextId = await contextFor(target.attachment, frame, args.world);
    } catch (error) {
      if (ctx.signal?.aborted) {
        throw new LayerError('CANCELLED', 'The call was cancelled while the frame was prepared. No script was run.');
      }
      throw error;
    }
    if (ctx.signal?.aborted) {
      throw new LayerError('CANCELLED', 'The call was cancelled while the frame was prepared. No script was run.');
    }
    await assertSameDocument(target.attachment, frame);
    let response: EvaluateResult;
    try {
      response = await cdp.send<EvaluateResult>(
        frame.sessionId,
        'Runtime.evaluate',
        {
          expression: args.code,
          ...(contextId !== undefined ? { contextId } : {}),
          awaitPromise: true,
          returnByValue: false,
          generatePreview: false,
          userGesture: false,
          disableBreaks: true,
          timeout: timeoutMs,
        },
        timeoutMs + COMMAND_GRACE_MS,
      );
    } catch (error) {
      if (ctx.signal?.aborted) {
        throw new LayerError(
          'CANCELLED',
          'The call was cancelled while the script ran; the layer stopped waiting and detached from the tab.',
          { delivered: true },
        );
      }
      const message = error instanceof Error ? error.message : String(error);
      const elapsed = performance.now() - start;
      // Chrome stops an evaluation at its `timeout`; depending on the build it answers with "Execution was
      // terminated", a generic "Internal error", or rejects the command. Only a late generic error is a timeout.
      const lateInternal = elapsed >= timeoutMs * 0.9 && /internal error/i.test(message);
      if (
        (error instanceof Error && error.name === 'CdpTimeoutError') ||
        lateInternal ||
        /execution was terminated|script execution.*timed out|terminated at the time limit/i.test(message)
      ) {
        if (error instanceof Error && error.name === 'CdpTimeoutError') stop();
        return { response: null, timedOut: true, ms: Math.round(elapsed) };
      }
      // A missing context fails before the expression runs; a destroyed context may have run part of it.
      afterSend(error, /cannot find context|no execution context/i.test(message) ? false : 'unknown');
    } finally {
      evaluating = false;
    }
    if (ctx.signal?.aborted) {
      throw new LayerError(
        'CANCELLED',
        'The call was cancelled while the script ran; the layer stopped waiting and detached from the tab.',
        { delivered: true },
      );
    }
    if (response.exceptionDetails && isTerminated(response.exceptionDetails)) {
      return { response: null, timedOut: true, ms: Math.round(performance.now() - start) };
    }
    return { response, timedOut: false, ms: Math.round(performance.now() - start) };
  } finally {
    ctx.signal?.removeEventListener('abort', onAbort);
    evaluating = false;
  }
}

export async function script(ctx: ToolContext, args: ScriptArgs): Promise<ToolOutcome<ScriptData>> {
  const world: ScriptWorld = args.world;
  const maxChars = args.maxChars ?? DEFAULT_MAX_CHARS;
  if (hasInvisibleCode(args.code)) {
    throw new LayerError(
      'INVALID_ARGUMENT',
      'The script contains invisible or direction-control characters. Remove them so the card shows exactly what runs.',
    );
  }
  const tabUrl = (await ctx.controller.host.tabs.get(ctx.tab().tabId))?.url ?? '';
  const target = await resolveFrame(ctx, args.ref, tabUrl);
  checkCancelled(ctx);
  // The card names the frame, the world and the code; the host's write policy may allow the run instead (Auto mode, or
  // a site set to Allow), which the receipt records.
  const decision = await ctx.session.decideWrite?.({
    category: 'script',
    site: siteOf(tabUrl),
    tabId: ctx.tab().tabId,
  });
  const autoApproved = decision?.decision === 'run' && decision.by === 'auto';
  if (!autoApproved)
    await confirmScript(ctx, {
      target: target.description,
      ...(target.frame.url && siteOf(target.frame.url) !== siteOf(tabUrl)
        ? { frameHost: siteOf(target.frame.url) }
        : {}),
      intent: args.intent,
      code: args.code,
      world,
    });
  checkCancelled(ctx);
  // The page may have changed while the user decided: the approval was for that document and that site.
  target.attachment = await ctx.attach();
  const frame = await revalidate(target);
  checkCancelled(ctx);
  // The script may change the page before it returns: no earlier capture may be reused after this call.
  ctx.tab().actionSeq++;
  const { response, timedOut, ms } = await evaluate(ctx, target, frame, args);
  const receipt: ActionReceipt = {
    action: 'script',
    target: target.description,
    mechanism: 'script',
    dispatched: true,
    effect: { verdict: 'unattributable', signals: [`world: ${world}`] },
    sensitive: 'script',
    confirmedByUser: !autoApproved,
    allowedBy: autoApproved ? 'auto' : 'user',
  };
  const data: ScriptData = {
    world,
    frameUrl: frame.url ? requestUrl(frame.url, tabUrl) : '',
    completed: !timedOut && !response?.exceptionDetails,
    ms,
  };
  const lines = [`script · tab ${ctx.tab().tabId} · ${world} world`];
  const notices: string[] = [];
  let pageText: string | undefined;
  if (timedOut) {
    data.timedOut = true;
    lines.push(`stopped at the ${args.timeoutMs ?? DEFAULT_TIMEOUT_MS} ms limit`);
    notices.push('The script did not finish. What it changed before it was stopped may remain on the page.');
  } else if (response?.exceptionDetails) {
    const bounded = boundException(scriptExceptionOf(response.exceptionDetails), maxChars);
    data.exception = bounded.exception;
    lines.push('the script threw');
    if (bounded.truncated) notices.push(`… the exception was cut to ${maxChars} characters.`);
    pageText = [
      `exception: ${data.exception.text}`,
      ...(data.exception.line !== undefined
        ? [`at line ${data.exception.line}${data.exception.column !== undefined ? `:${data.exception.column}` : ''}`]
        : []),
      ...(data.exception.stack ? ['', data.exception.stack] : []),
    ].join('\n');
  } else if (response) {
    if (ctx.signal?.aborted) {
      throw new LayerError('CANCELLED', 'The call was cancelled after the script ran; its result was not read.', {
        delivered: true,
      });
    }
    const result = response.result;
    let serialized: SerializedScriptValue | null = null;
    if (result.objectId) {
      const stopSerializing = () => void target.attachment.close().catch(() => undefined);
      const onAbort = () => stopSerializing();
      ctx.signal?.addEventListener('abort', onAbort);
      try {
        const called = await target.attachment.cdp.send<CallResult>(frame.sessionId, 'Runtime.callFunctionOn', {
          objectId: result.objectId,
          functionDeclaration: SERIALIZER_SOURCE,
          arguments: [{ value: maxChars }, { value: MAX_DEPTH }, { value: MAX_NODES }],
          returnByValue: true,
          awaitPromise: false,
        });
        if (called.exceptionDetails) {
          notices.push('The result could not be serialized; its description is shown instead.');
          serialized = {
            json: JSON.stringify(called.exceptionDetails.exception?.description ?? called.exceptionDetails.text ?? ''),
            omitted: ['serialization'],
            truncated: false,
          };
        } else if (called.result.value) {
          serialized = called.result.value;
        }
      } catch (error) {
        if (ctx.signal?.aborted) {
          throw new LayerError('CANCELLED', 'The call was cancelled while the result was read.', {
            delivered: true,
          });
        }
        afterSend(error);
      } finally {
        ctx.signal?.removeEventListener('abort', onAbort);
        await target.attachment.cdp
          .send(frame.sessionId, 'Runtime.releaseObject', { objectId: result.objectId })
          .catch(() => undefined);
      }
    }
    if (ctx.signal?.aborted) {
      throw new LayerError('CANCELLED', 'The call was cancelled after the script ran; its result was not returned.', {
        delivered: true,
      });
    }
    const value = scriptValueOf(result, serialized, maxChars);
    if (value.value !== undefined) data.value = value.value;
    if (value.text !== undefined) data.text = value.text;
    if (value.truncated) data.truncated = true;
    if (value.omitted) data.omitted = value.omitted;
    pageText = value.text ?? JSON.stringify(value.value) ?? 'null';
    lines.push('ok');
    const structural = value.omitted?.some(kind => ['depth', 'nodes', 'length', 'accessor'].includes(kind)) ?? false;
    if (value.omitted?.includes('string')) {
      notices.push('… a long string was shortened to 4,000 characters.');
    }
    if (value.truncated && !structural && !value.omitted?.includes('string')) {
      notices.push(`… the result was cut to ${maxChars} characters.`);
    }
    if (value.omitted?.length) notices.push(`… left out of the result: ${value.omitted.join(', ')}.`);
  }
  return {
    data,
    receipt,
    lines,
    ...(pageText !== undefined ? { pageText } : {}),
    notices,
    sourceSite: frame.url || tabUrl,
  };
}
