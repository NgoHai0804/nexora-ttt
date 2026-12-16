// Bounded, read-only diagnostics buffers for one tab: console messages and network requests, filled from CDP events
// the controller subscribes to on attach. Nothing here touches the page. Bodies are not held: they are read on demand.
import type { SessionId } from '../ports';
import { requestUrl } from '../text';
import { MASK } from './masking';

/** The most messages held per tab; older ones are dropped. */
export const MAX_CONSOLE = 500;
/** The most requests held per tab; older ones are dropped. */
export const MAX_NETWORK = 500;
/** A single message's text is cut to this many characters. */
export const MAX_CONSOLE_TEXT = 2_000;
/** Header names whose value is never printed; a secret can hide in any of them. */
const SENSITIVE_HEADERS =
  /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|x-auth-token|x-csrf-token|x-xsrf-token|api-key|apikey)$/i;

export type ConsoleLevel = 'log' | 'info' | 'warning' | 'error' | 'debug' | 'exception';

export interface ConsoleEntry {
  level: ConsoleLevel;
  text: string;
  /** Epoch milliseconds. */
  at: number;
  url?: string;
  line?: number;
}

export interface NetworkEntry {
  requestId: string;
  sessionId: SessionId;
  method: string;
  /** Origin and path, without user information, query or fragment; what a result prints. */
  displayUrl: string;
  type?: string;
  status?: number;
  statusText?: string;
  mimeType?: string;
  /** Epoch milliseconds. */
  at: number;
  finished: boolean;
  failed?: boolean;
  errorText?: string;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
}

interface RemoteObject {
  type: string;
  value?: unknown;
  description?: string;
  unserializableValue?: string;
}

function cut(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** One console argument as text: a string as it is, a primitive by its value, anything else by its description. */
export function describeRemoteObject(object: RemoteObject): string {
  if (object.type === 'string') return typeof object.value === 'string' ? object.value : (object.description ?? '');
  if (object.unserializableValue !== undefined) return object.unserializableValue;
  if (object.value !== undefined && object.value !== null) {
    return typeof object.value === 'string' ? object.value : JSON.stringify(object.value);
  }
  if (object.description) return object.description;
  return object.type;
}

/** The arguments of a console call as one line. */
export function consoleText(args: RemoteObject[]): string {
  return cut(args.map(describeRemoteObject).join(' '), MAX_CONSOLE_TEXT);
}

/** `Runtime.consoleAPICalled`'s type as one of the result's levels. */
export function levelFromConsoleType(type: string): ConsoleLevel {
  if (type === 'warning') return 'warning';
  if (type === 'error' || type === 'assert') return 'error';
  if (type === 'debug' || type === 'verbose') return 'debug';
  if (type === 'info') return 'info';
  return 'log';
}

/** A `Log.entryAdded` level as one of the result's levels. */
export function levelFromLog(level: string | undefined): ConsoleLevel {
  if (level === 'error') return 'error';
  if (level === 'warning') return 'warning';
  if (level === 'info') return 'info';
  if (level === 'verbose') return 'debug';
  return 'log';
}

/** A copy of headers with sensitive names masked; other names are kept for diagnosis. */
export function redactHeaders(headers: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!headers) return undefined;
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) out[name] = SENSITIVE_HEADERS.test(name.trim()) ? MASK : value;
  return out;
}

function keyOf(sessionId: SessionId, requestId: string): string {
  return `${sessionId ?? ''}|${requestId}`;
}

/** A separate, live buffer per attached tab. `reset` makes it as if nothing had been seen. */
export class Diagnostics {
  #console: ConsoleEntry[] = [];
  #network: NetworkEntry[] = [];
  #byId = new Map<string, NetworkEntry>();

  reset(): void {
    this.#console = [];
    this.#network = [];
    this.#byId.clear();
  }

  #pushConsole(entry: ConsoleEntry): void {
    this.#console.push(entry);
    if (this.#console.length > MAX_CONSOLE) this.#console.shift();
  }

  /** `Log.entryAdded`: a message the browser itself logged. */
  addLog(params: unknown): void {
    const entry = (
      params as { entry?: { level?: string; text?: string; url?: string; lineNumber?: number; timestamp?: number } }
    ).entry;
    if (!entry) return;
    this.#pushConsole({
      level: levelFromLog(entry.level),
      text: cut(entry.text ?? '', MAX_CONSOLE_TEXT),
      at: entry.timestamp !== undefined ? Math.round(entry.timestamp) : Date.now(),
      url: entry.url,
      line: entry.lineNumber,
    });
  }

  /** `Runtime.consoleAPICalled`: a call to console.* in the page. */
  addConsole(params: unknown): void {
    const p = params as {
      type?: string;
      args?: RemoteObject[];
      timestamp?: number;
      stackTrace?: { callFrames?: Array<{ url: string; lineNumber: number }> };
    };
    const frame = p.stackTrace?.callFrames?.[0];
    this.#pushConsole({
      level: levelFromConsoleType(p.type ?? 'log'),
      text: consoleText(p.args ?? []),
      at: p.timestamp !== undefined ? Math.round(p.timestamp) : Date.now(),
      url: frame?.url,
      line: frame?.lineNumber,
    });
  }

  /** `Runtime.exceptionThrown`: an uncaught exception. */
  addException(params: unknown): void {
    const p = params as {
      timestamp?: number;
      exceptionDetails?: { text?: string; exception?: { description?: string }; url?: string; lineNumber?: number };
    };
    const details = p.exceptionDetails;
    if (!details) return;
    this.#pushConsole({
      level: 'exception',
      text: cut(details.exception?.description ?? details.text ?? 'Uncaught exception', MAX_CONSOLE_TEXT),
      at: p.timestamp !== undefined ? Math.round(p.timestamp) : Date.now(),
      url: details.url,
      line: details.lineNumber,
    });
  }

  /** `Network.requestWillBeSent`. */
  addRequest(params: unknown, sessionId: SessionId): void {
    const p = params as {
      requestId: string;
      type?: string;
      documentURL?: string;
      wallTime?: number;
      request: { method: string; url: string; headers?: Record<string, string> };
    };
    const entry: NetworkEntry = {
      requestId: p.requestId,
      sessionId,
      method: p.request.method,
      displayUrl: requestUrl(p.request.url, p.documentURL ?? p.request.url),
      type: p.type,
      at: p.wallTime !== undefined ? Math.round(p.wallTime * 1000) : Date.now(),
      finished: false,
      requestHeaders: redactHeaders(p.request.headers),
    };
    this.#byId.set(keyOf(sessionId, p.requestId), entry);
    this.#network.push(entry);
    if (this.#network.length > MAX_NETWORK) {
      const dropped = this.#network.shift();
      if (dropped) this.#byId.delete(keyOf(dropped.sessionId, dropped.requestId));
    }
  }

  /** `Network.responseReceived`. */
  addResponse(params: unknown, sessionId: SessionId): void {
    const p = params as {
      requestId: string;
      type?: string;
      response: { status: number; statusText?: string; mimeType?: string; headers?: Record<string, string> };
    };
    const entry = this.#byId.get(keyOf(sessionId, p.requestId));
    if (!entry) return;
    entry.status = p.response.status;
    entry.statusText = p.response.statusText;
    entry.mimeType = p.response.mimeType;
    if (!entry.type) entry.type = p.type;
    entry.responseHeaders = redactHeaders(p.response.headers);
  }

  /** `Network.loadingFinished`. */
  addFinished(params: unknown, sessionId: SessionId): void {
    const entry = this.#byId.get(keyOf(sessionId, (params as { requestId: string }).requestId));
    if (entry) entry.finished = true;
  }

  /** `Network.loadingFailed`. */
  addFailed(params: unknown, sessionId: SessionId): void {
    const p = params as { requestId: string; errorText?: string };
    const entry = this.#byId.get(keyOf(sessionId, p.requestId));
    if (!entry) return;
    entry.failed = true;
    entry.finished = true;
    entry.errorText = p.errorText;
  }

  /** The newest entries that match, and how many older ones were left out. */
  consoleEntries(filter: { levels?: readonly ConsoleLevel[]; since?: number; limit?: number }): {
    entries: ConsoleEntry[];
    hidden: number;
  } {
    let list = this.#console;
    if (filter.levels?.length) list = list.filter(e => filter.levels!.includes(e.level));
    if (filter.since !== undefined) list = list.filter(e => e.at >= filter.since!);
    const total = list.length;
    const limit = filter.limit ?? 50;
    const entries = total > limit ? list.slice(total - limit) : [...list];
    return { entries, hidden: total - entries.length };
  }

  /** The newest requests that match, and how many older ones were left out. */
  networkEntries(filter: { filter?: string; resourceType?: string; status?: number; since?: number; limit?: number }): {
    entries: NetworkEntry[];
    hidden: number;
  } {
    let list = this.#network;
    // Matched against the printed address only: the raw URL still holds query and userinfo, and letting a filter test
    // it would let a caller recover a hidden value from which filters match.
    if (filter.filter) list = list.filter(e => e.displayUrl.includes(filter.filter!));
    if (filter.resourceType) list = list.filter(e => e.type === filter.resourceType);
    if (filter.status !== undefined) list = list.filter(e => e.status === filter.status);
    if (filter.since !== undefined) list = list.filter(e => e.at >= filter.since!);
    const total = list.length;
    const limit = filter.limit ?? 50;
    const entries = total > limit ? list.slice(total - limit) : [...list];
    return { entries, hidden: total - entries.length };
  }

  /** The request with this id, newest first, whatever its session. */
  find(requestId: string): NetworkEntry | undefined {
    for (let i = this.#network.length - 1; i >= 0; i--)
      if (this.#network[i].requestId === requestId) return this.#network[i];
    return undefined;
  }
}
