// Turning a CDP Runtime result into what a script tool returns: exceptions as values, and a value serialized inside
// the page into JSON that is safe, bounded and explicit about what was left out. Pure functions, tested over recorded
// payloads; the serializer runs in the page through Runtime.callFunctionOn.

/** The fields of a CDP RemoteObject the layer uses. */
export interface RemoteObjectLike {
  type?: string;
  subtype?: string;
  className?: string;
  description?: string;
  value?: unknown;
  unserializableValue?: string;
  objectId?: string;
}

export interface ExceptionDetailsLike {
  text?: string;
  lineNumber?: number;
  columnNumber?: number;
  exception?: RemoteObjectLike;
}

/** What the in-page serializer returns. `json` is cut to the requested length when the value was too large. */
export interface SerializedScriptValue {
  json: string;
  omitted: string[];
  truncated: boolean;
}

export interface ScriptException {
  text: string;
  stack?: string;
  line?: number;
  column?: number;
}

export interface ScriptValue {
  value?: unknown;
  text?: string;
  truncated?: boolean;
  omitted?: string[];
}

/** The only omission kinds the layer will repeat; anything else in the page's array is ignored. */
const OMITTED_KINDS = new Set([
  'undefined',
  'symbol',
  'function',
  'depth',
  'node',
  'circular',
  'error object',
  'map',
  'set',
  'length',
  'nodes',
  'string',
  'accessor',
  'unreadable',
]);

/** The serializer output is page-controlled; accept it only when it has the expected shape. */
function isSerialized(value: unknown): value is SerializedScriptValue {
  if (!value || typeof value !== 'object') return false;
  try {
    const v = value as Partial<Record<keyof SerializedScriptValue, unknown>>;
    return typeof v.json === 'string' && Array.isArray(v.omitted) && typeof v.truncated === 'boolean';
  } catch {
    return false;
  }
}

function safeOmitted(value: unknown): string[] | undefined {
  try {
    if (!Array.isArray(value)) return undefined;
    const length = typeof value.length === 'number' ? Math.min(value.length, 1_000) : 0;
    const kinds: string[] = [];
    for (let i = 0; i < length && kinds.length < 20; i++) {
      const kind = value[i];
      if (typeof kind === 'string' && OMITTED_KINDS.has(kind) && !kinds.includes(kind)) kinds.push(kind);
    }
    return kinds.length ? kinds : undefined;
  } catch {
    return undefined;
  }
}

/** A thrown script error as a result: its message and, when Chrome gives one, its stack. */
export function scriptExceptionOf(details: ExceptionDetailsLike): ScriptException {
  const description = details.exception?.description;
  const lines = typeof description === 'string' ? description.split('\n') : [];
  const text = (lines[0] || details.text || 'The script threw').trim();
  const stack = lines.length > 1 ? description : undefined;
  return {
    text,
    ...(stack ? { stack } : {}),
    ...(typeof details.lineNumber === 'number' ? { line: details.lineNumber } : {}),
    ...(typeof details.columnNumber === 'number' ? { column: details.columnNumber } : {}),
  };
}

/** Cut a thrown error to the same result budget as a value, and say whether anything was cut. */
export function boundException(
  exception: ScriptException,
  maxChars: number,
): {
  exception: ScriptException;
  truncated: boolean;
} {
  const cut = (text: string, limit: number): string =>
    text.length > limit ? `${text.slice(0, Math.max(0, limit - 1))}…` : text;
  const text = cut(exception.text, maxChars);
  const room = maxChars - text.length - 1;
  const stack = exception.stack && room > 1 ? cut(exception.stack, room) : undefined;
  const base = { ...exception, text };
  delete base.stack;
  return {
    exception: { ...base, ...(stack ? { stack } : {}) },
    truncated:
      text.length < exception.text.length || (exception.stack ? (stack?.length ?? 0) < exception.stack.length : false),
  };
}

/** Whether CDP's exception is the execution being stopped at its time limit (`Runtime.terminateExecution`, or `timeout`). */
export function isTerminated(details: ExceptionDetailsLike): boolean {
  const description = details.exception?.description ?? '';
  return /execution was terminated|terminated execution|script execution.*terminat/i.test(
    `${details.text ?? ''} ${description}`,
  );
}

/**
 * The JSON a primitive result stands for. `undefined` has no JSON value; CDP calls it an unserializable value, and it
 * is reported as a word so the model knows the script returned nothing.
 */
function primitiveJson(result: RemoteObjectLike): string {
  if (result.type === 'undefined') return '"undefined"';
  if (result.unserializableValue !== undefined) return JSON.stringify(result.unserializableValue);
  if (result.value !== undefined) {
    try {
      return JSON.stringify(result.value) ?? 'null';
    } catch {
      return JSON.stringify(String(result.value));
    }
  }
  if (result.description !== undefined) return JSON.stringify(result.description);
  return 'null';
}

/**
 * The value a script returned, from the evaluate result and, for an object, its serializer output. Text is always
 * available; `value` only when the JSON parsed, so a cut result is shown as a prefix and never pretended to be whole.
 */
export function scriptValueOf(
  result: RemoteObjectLike,
  serialized: SerializedScriptValue | null,
  maxChars: number,
): ScriptValue {
  const trusted = serialized && isSerialized(serialized) ? serialized : null;
  const raw = trusted ? trusted.json : primitiveJson(result);
  const json = raw.length > maxChars ? raw.slice(0, maxChars) : raw;
  const truncated = (trusted?.truncated ?? false) || raw.length > maxChars;
  const omitted = safeOmitted(trusted?.omitted);
  try {
    const value = JSON.parse(json) as unknown;
    return {
      value,
      text: json,
      ...(truncated ? { truncated: true } : {}),
      ...(omitted ? { omitted } : {}),
    };
  } catch {
    // A cut JSON string is a prefix, not a value; say it was cut rather than guess.
    return {
      text: json,
      truncated: true,
      ...(omitted ? { omitted } : {}),
    };
  }
}

/**
 * The serializer, sent as one function through Runtime.callFunctionOn on the result's objectId. It builds a plain JSON
 * tree: cycles, functions, DOM nodes, getters that throw, depth and node count are replaced by a marker and counted in
 * `omitted`. The JSON is cut to `maxChars`; the result then says it was truncated.
 */
export const SERIALIZER_SOURCE = `function (maxChars, maxDepth, maxNodes) {
  const omitted = [];
  let nodes = 0;
  let size = 0;
  let cut = false;
  const seen = new WeakSet();
  const note = kind => {
    if (omitted.length >= 20) return;
    for (let i = 0; i < omitted.length; i++) if (omitted[i] === kind) return;
    omitted[omitted.length] = kind;
  };
  const tooLarge = () => {
    if (size <= maxChars) return false;
    cut = true;
    note('length');
    return true;
  };
  const text = value => {
    let string = String(value);
    if (string.length > 4000) {
      string = string.slice(0, 3999) + '…';
      cut = true;
      note('string');
    }
    if (size + string.length > maxChars) {
      string = string.slice(0, Math.max(0, maxChars - size));
      cut = true;
      note('length');
    }
    size += string.length;
    return string;
  };
  const collect = (iterator, map) => {
    const out = [];
    let count = 0;
    for (const item of iterator) {
      if (count++ >= maxNodes || tooLarge()) {
        cut = true;
        note('length');
        break;
      }
      out.push(map(item));
    }
    return out;
  };
  const walk = (value, depth) => {
    nodes++;
    if (nodes > maxNodes || tooLarge()) { cut = true; note('nodes'); return '[omitted]'; }
    if (value === null) return null;
    const kind = typeof value;
    if (kind === 'string') return text(value);
    if (kind === 'number') return Number.isFinite(value) ? value : String(value);
    if (kind === 'boolean') return value;
    if (kind === 'undefined') { note('undefined'); return null; }
    if (kind === 'bigint') return value.toString() + 'n';
    if (kind === 'symbol') { note('symbol'); return '[symbol]'; }
    if (kind === 'function') { note('function'); return '[function ' + (value.name || 'anonymous') + ']'; }
    if (depth >= maxDepth) { cut = true; note('depth'); return '[depth]'; }
    if (typeof Node !== 'undefined' && value instanceof Node) {
      note('node');
      return '[' + String(value.nodeName || 'node').toLowerCase() + ']';
    }
    if (seen.has(value)) { note('circular'); return '[circular]'; }
    seen.add(value);
    try {
      if (value instanceof Error) {
        note('error object');
        return {
          name: String(value.name),
          message: text(value.message),
          ...(value.stack ? { stack: text(value.stack) } : {}),
        };
      }
      if (value instanceof Date) return isNaN(value.getTime()) ? '[invalid date]' : value.toISOString();
      if (typeof Map !== 'undefined' && value instanceof Map) {
        note('map');
        return collect(value.entries(), ([key, item]) => [walk(key, depth + 1), walk(item, depth + 1)]);
      }
      if (typeof Set !== 'undefined' && value instanceof Set) {
        note('set');
        return collect(value.values(), item => walk(item, depth + 1));
      }
      if (Array.isArray(value)) {
        const length = value.length;
        const limit = Math.min(length, maxNodes);
        if (limit < length) { cut = true; note('length'); }
        const out = [];
        for (let i = 0; i < limit; i++) {
          if (tooLarge()) { cut = true; note('length'); break; }
          const desc = Object.getOwnPropertyDescriptor(value, String(i));
          if (!desc) { cut = true; note('length'); break; }
          if (!('value' in desc)) { note('accessor'); continue; }
          out.push(walk(desc.value, depth + 1));
        }
        return out;
      }
      const out = {};
      const keys = Object.keys(value);
      const limit = Math.min(keys.length, maxNodes);
      if (limit < keys.length) { cut = true; note('length'); }
      for (let i = 0; i < limit; i++) {
        const key = keys[i];
        if (tooLarge()) { cut = true; note('length'); break; }
        if (size + key.length > maxChars) { cut = true; note('length'); break; }
        size += key.length;
        const desc = Object.getOwnPropertyDescriptor(value, key);
        if (!desc) { cut = true; note('length'); break; }
        if (!('value' in desc)) { note('accessor'); continue; }
        out[key] = walk(desc.value, depth + 1);
      }
      return out;
    } catch (error) {
      note('unreadable');
      return '[unreadable]';
    }
  };
  let json;
  try {
    json = JSON.stringify(walk(this, 0));
  } catch (error) {
    cut = true;
    json = JSON.stringify('[unserializable: ' + text(error && error.message || error) + ']');
  }
  if (json === undefined) json = 'null';
  const truncated = cut || json.length > maxChars;
  return { json: json.length > maxChars ? json.slice(0, maxChars) : json, omitted, truncated };
}`;
