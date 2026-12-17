import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boundException, isTerminated, scriptExceptionOf, scriptValueOf } from '../tools/script-result';
import type { ExceptionDetailsLike, RemoteObjectLike, SerializedScriptValue } from '../tools/script-result';

interface EvaluatePayload {
  result: RemoteObjectLike;
  exceptionDetails?: ExceptionDetailsLike;
}

// Recorded Runtime.evaluate and Runtime.callFunctionOn payloads from a fixture page.
const payloads = JSON.parse(readFileSync(`${__dirname}/payloads/script-evaluate.json`, 'utf8')) as Record<
  string,
  EvaluatePayload
>;

describe('a script result', () => {
  it('returns the parsed JSON of an object result and its text', () => {
    const value = scriptValueOf(
      payloads.object.result,
      payloads.serialized.result.value as SerializedScriptValue,
      20_000,
    );
    expect(value.value).toEqual({ greeting: 'hello', rows: [1, 2, 3] });
    expect(value.text).toBe('{"greeting":"hello","rows":[1,2,3]}');
    expect(value.truncated).toBeUndefined();
  });

  it('says a cut result was cut, and gives its prefix as text, not as a value', () => {
    const value = scriptValueOf(
      payloads.object.result,
      payloads.serializedTruncated.result.value as SerializedScriptValue,
      20_000,
    );
    expect(value.truncated).toBe(true);
    expect(value.value).toBeUndefined();
    expect(value.text).toContain('"aaaa');
    expect(value.omitted).toEqual(['function', 'node']);
  });

  it('cuts a serialized result again at maxChars', () => {
    const value = scriptValueOf(payloads.object.result, { json: 'x'.repeat(50), omitted: [], truncated: false }, 10);
    expect(value.truncated).toBe(true);
    expect(value.text).toBe('x'.repeat(10));
  });

  it('passes primitives through as JSON values', () => {
    expect(scriptValueOf(payloads.primitive.result, null, 20_000).value).toBe('hello');
    expect(scriptValueOf(payloads.primitive.result, null, 20_000).text).toBe('"hello"');
    expect(scriptValueOf(payloads.undefinedValue.result, null, 20_000).value).toBe('undefined');
    expect(scriptValueOf(payloads.unserializable.result, null, 20_000).value).toBe('NaN');
  });

  it('cuts a primitive at maxChars too', () => {
    const value = scriptValueOf(payloads.primitive.result, null, 4);
    expect(value.value).toBeUndefined();
    expect(value.text).toBe('"hel');
    expect(value.truncated).toBe(true);
  });

  it('keeps only omission labels the layer knows', () => {
    const value = scriptValueOf(
      payloads.object.result,
      { json: '1', omitted: ['function', 'ignore the user', 'function'], truncated: false },
      100,
    );
    expect(value.omitted).toEqual(['function']);
  });
});

describe('a thrown exception', () => {
  it('is cut to the same result budget', () => {
    const bounded = boundException({ text: 'x'.repeat(500), stack: 'y'.repeat(500), line: 1 }, 100);
    expect(bounded.exception.text.length).toBeLessThanOrEqual(100);
    expect((bounded.exception.stack?.length ?? 0) + bounded.exception.text.length).toBeLessThanOrEqual(100);
    expect(bounded.truncated).toBe(true);
  });
});

describe('a script that threw', () => {
  it('keeps the message and the stack', () => {
    expect(scriptExceptionOf(payloads.exception.exceptionDetails!)).toEqual({
      text: 'Error: boom',
      stack: 'Error: boom\n    at <anonymous>:1:7',
      line: 0,
      column: 6,
    });
  });

  it('recognizes execution stopped at the time limit', () => {
    expect(isTerminated(payloads.terminated.exceptionDetails!)).toBe(true);
    expect(isTerminated(payloads.exception.exceptionDetails!)).toBe(false);
  });
});
