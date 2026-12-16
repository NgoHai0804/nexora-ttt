import { describe, expect, it } from 'vitest';
import {
  consoleText,
  describeRemoteObject,
  Diagnostics,
  levelFromConsoleType,
  levelFromLog,
  MAX_CONSOLE,
  MAX_CONSOLE_TEXT,
  MAX_NETWORK,
  redactHeaders,
} from '../perception/diagnostics';

describe('console arguments', () => {
  it('describes a string, a primitive, an object and an unserializable value', () => {
    expect(describeRemoteObject({ type: 'string', value: 'hello' })).toBe('hello');
    expect(describeRemoteObject({ type: 'number', value: 42 })).toBe('42');
    expect(describeRemoteObject({ type: 'boolean', value: true })).toBe('true');
    expect(describeRemoteObject({ type: 'object', description: 'Array(3)' })).toBe('Array(3)');
    expect(describeRemoteObject({ type: 'number', unserializableValue: 'NaN' })).toBe('NaN');
    expect(describeRemoteObject({ type: 'undefined' })).toBe('undefined');
  });

  it('joins the arguments and cuts the text to the limit', () => {
    expect(
      consoleText([
        { type: 'string', value: 'a' },
        { type: 'number', value: 1 },
      ]),
    ).toBe('a 1');
    const long = consoleText([{ type: 'string', value: 'x'.repeat(5000) }]);
    expect(long.length).toBeLessThanOrEqual(MAX_CONSOLE_TEXT);
    expect(long.endsWith('…')).toBe(true);
  });
});

describe('levels', () => {
  it('maps console.* types', () => {
    expect(levelFromConsoleType('warning')).toBe('warning');
    expect(levelFromConsoleType('error')).toBe('error');
    expect(levelFromConsoleType('assert')).toBe('error');
    expect(levelFromConsoleType('debug')).toBe('debug');
    expect(levelFromConsoleType('verbose')).toBe('debug');
    expect(levelFromConsoleType('info')).toBe('info');
    expect(levelFromConsoleType('log')).toBe('log');
  });

  it('maps log entry levels', () => {
    expect(levelFromLog('error')).toBe('error');
    expect(levelFromLog('warning')).toBe('warning');
    expect(levelFromLog('verbose')).toBe('debug');
    expect(levelFromLog(undefined)).toBe('log');
  });
});

describe('header redaction', () => {
  it('masks sensitive names and keeps the rest', () => {
    const headers = redactHeaders({
      Authorization: 'Bearer secret',
      Cookie: 'sid=1',
      'Set-Cookie': 'a=b',
      'Content-Type': 'application/json',
    });
    expect(headers).toEqual({
      Authorization: '••••••',
      Cookie: '••••••',
      'Set-Cookie': '••••••',
      'Content-Type': 'application/json',
    });
    expect(redactHeaders(undefined)).toBeUndefined();
  });
});

describe('Diagnostics buffer', () => {
  it('keeps the newest console messages within the cap', () => {
    const d = new Diagnostics();
    for (let i = 0; i < MAX_CONSOLE + 5; i++) d.addConsole({ type: 'log', args: [{ type: 'number', value: i }] });
    const { entries } = d.consoleEntries({ limit: MAX_CONSOLE + 100 });
    expect(entries).toHaveLength(MAX_CONSOLE);
    expect(entries[entries.length - 1].text).toBe(String(MAX_CONSOLE + 4));
  });

  it('filters console entries by level and reports how many were hidden', () => {
    const d = new Diagnostics();
    d.addConsole({ type: 'log', args: [{ type: 'string', value: 'one' }] });
    d.addConsole({ type: 'error', args: [{ type: 'string', value: 'two' }] });
    d.addException({ exceptionDetails: { exception: { description: 'Error: boom' } } });
    expect(d.consoleEntries({ limit: 50 }).entries).toHaveLength(3);
    const errors = d.consoleEntries({ levels: ['error', 'exception'] });
    expect(errors.entries.map(e => e.text)).toEqual(['two', 'Error: boom']);
    const limited = d.consoleEntries({ limit: 1 });
    expect(limited.entries).toHaveLength(1);
    expect(limited.hidden).toBe(2);
  });

  it('tracks requests and their responses, and drops the oldest past the cap', () => {
    const d = new Diagnostics();
    for (let i = 0; i < MAX_NETWORK + 3; i++) {
      d.addRequest(
        {
          requestId: `r${i}`,
          type: 'XHR',
          documentURL: 'http://site.test/',
          request: { method: 'GET', url: `http://site.test/${i}` },
        },
        undefined,
      );
    }
    expect(d.find('r0')).toBeUndefined();
    expect(d.find(`r${MAX_NETWORK + 2}`)).toBeDefined();

    d.addRequest(
      {
        requestId: 'post',
        type: 'XHR',
        documentURL: 'http://site.test/page',
        request: { method: 'POST', url: 'http://site.test/api/x?token=abc', headers: { Authorization: 'Bearer z' } },
      },
      undefined,
    );
    d.addResponse({ requestId: 'post', response: { status: 422, mimeType: 'application/json' } }, undefined);
    d.addFinished({ requestId: 'post' }, undefined);
    const entry = d.find('post')!;
    expect(entry.displayUrl).toBe('/api/x?…');
    expect(entry.status).toBe(422);
    expect(entry.finished).toBe(true);
    expect(entry.requestHeaders!.Authorization).toBe('••••••');
  });

  it('filters requests by address, status and type, and reports hidden', () => {
    const d = new Diagnostics();
    d.addRequest(
      { requestId: 'a', documentURL: 'http://site.test/', request: { method: 'GET', url: 'http://site.test/app.js' } },
      undefined,
    );
    d.addResponse({ requestId: 'a', response: { status: 200 } }, undefined);
    d.addRequest(
      {
        requestId: 'b',
        type: 'XHR',
        documentURL: 'http://site.test/',
        request: { method: 'POST', url: 'http://site.test/api/x' },
      },
      undefined,
    );
    d.addResponse({ requestId: 'b', response: { status: 500 } }, undefined);
    expect(d.networkEntries({ status: 500 }).entries.map(e => e.requestId)).toEqual(['b']);
    expect(d.networkEntries({ filter: 'app.js' }).entries.map(e => e.requestId)).toEqual(['a']);
    expect(d.networkEntries({ resourceType: 'XHR' }).entries.map(e => e.requestId)).toEqual(['b']);
    const limited = d.networkEntries({ limit: 1 });
    expect(limited.entries).toHaveLength(1);
    expect(limited.hidden).toBe(1);
  });

  it('does not let a filter test the hidden query', () => {
    const d = new Diagnostics();
    d.addRequest(
      {
        requestId: 's',
        documentURL: 'http://site.test/',
        request: { method: 'GET', url: 'http://site.test/verify?code=246810' },
      },
      undefined,
    );
    expect(d.networkEntries({ filter: '246810' }).entries).toHaveLength(0);
    expect(d.networkEntries({ filter: 'code=' }).entries).toHaveLength(0);
    expect(d.networkEntries({ filter: '/verify' }).entries).toHaveLength(1);
  });

  it('marks a failed request and clears on reset', () => {
    const d = new Diagnostics();
    d.addRequest({ requestId: 'x', request: { method: 'GET', url: 'http://site.test/x' } }, undefined);
    d.addFailed({ requestId: 'x', errorText: 'net::ERR_FAILED' }, undefined);
    expect(d.find('x')).toMatchObject({ failed: true, finished: true, errorText: 'net::ERR_FAILED' });
    d.reset();
    expect(d.find('x')).toBeUndefined();
    expect(d.consoleEntries({}).entries).toHaveLength(0);
    expect(d.networkEntries({}).entries).toHaveLength(0);
  });
});
