import { describe, expect, it } from 'vitest';
import {
  argsJsonSchema,
  cleanExpectation,
  cleanReadArgs,
  cleanScreenshotArgs,
  ClickArgsSchema,
  DEFAULT_HINTS,
  DELIVERED_HINTS,
  ERROR_CODES,
  hintFor,
  isReadOnly,
  isPointTarget,
  isSelectorTarget,
  LayerError,
  listTools,
  ScreenshotArgsSchema,
  TargetSchema,
  TOOL_SPECS,
  toolSpec,
} from '../index';

describe('targets', () => {
  it('advertises and enforces a 15s click limit without changing other tool timeouts', () => {
    const target = { ref: 'el11' };
    expect(argsJsonSchema(toolSpec('click')!)).toMatchObject({
      properties: { timeoutMs: { maximum: 15_000, description: expect.stringContaining('Prefer 5000 ms') } },
    });
    for (const timeoutMs of [1, 5_000, 15_000, 15_001, 30_000, 120_000]) {
      expect(ClickArgsSchema.parse({ target, timeoutMs }).timeoutMs).toBe(Math.min(timeoutMs, 15_000));
    }
    expect(ClickArgsSchema.parse({ target }).timeoutMs).toBeUndefined();
    expect(ClickArgsSchema.safeParse({ target, timeoutMs: 0 }).success).toBe(false);
    expect(ScreenshotArgsSchema.parse({ timeoutMs: 120_000 }).timeoutMs).toBe(120_000);
  });

  it('accepts each target form', () => {
    expect(TargetSchema.safeParse({ ref: 'e12' }).success).toBe(true);
    expect(TargetSchema.safeParse({ role: 'button', name: 'Delete', nth: 1, within: 'e3' }).success).toBe(true);
    expect(TargetSchema.safeParse({ selector: '#pay' }).success).toBe(true);
    expect(TargetSchema.safeParse({ x: 10, y: 20 }).success).toBe(true);
  });

  it('rejects mixed or empty targets', () => {
    expect(TargetSchema.safeParse({ ref: 'e12', x: 1, y: 2 }).success).toBe(false);
    expect(TargetSchema.safeParse({}).success).toBe(false);
    expect(TargetSchema.safeParse({ ref: '' }).success).toBe(false);
  });

  it('rejects unknown arguments', () => {
    expect(ClickArgsSchema.safeParse({ target: { ref: 'e1' }, force: true }).success).toBe(false);
  });

  it('accepts a false newDocument and drops filler expectations some models send', () => {
    expect(ClickArgsSchema.safeParse({ target: { ref: 'e1' }, expect: { newDocument: false } }).success).toBe(true);
    const filler = { url: '', text: '', textGone: '', value: '', checked: false, gone: false };
    expect(cleanExpectation(filler)).toBeUndefined();
    expect(cleanExpectation({ ...filler, newDocument: false })).toBeUndefined();
    expect(cleanExpectation({ ...filler, text: 'Màn 1' })).toEqual({ text: 'Màn 1' });
    expect(cleanExpectation({ ...filler, checked: true })).toEqual({ checked: true });
    expect(cleanExpectation({ ...filler, newDocument: true })).toEqual({ newDocument: true });
    // A caller that sends only what it means keeps an explicit false.
    expect(cleanExpectation({ checked: false })).toEqual({ checked: false });
    expect(cleanExpectation({ gone: false })).toEqual({ gone: false });
  });

  it('lets a read with a ref and a filled regionName use the ref, and keeps the other scopes', () => {
    expect(cleanReadArgs({ ref: 'e1', regionName: 'Main' })).toEqual({ ref: 'e1' });
    const withDialog = { ref: 'e1', dialogOnly: false, regionName: 'Main' };
    expect(cleanReadArgs(withDialog)).toEqual({ ref: 'e1', dialogOnly: false });
    expect(cleanReadArgs({ regionName: 'Main' })).toEqual({ regionName: 'Main' });
    expect(cleanReadArgs({ dialogOnly: true })).toEqual({ dialogOnly: true });
  });

  it('selects clip before fullPage before ref without changing the original request', () => {
    const clip = { x: 0, y: 0, width: 1200, height: 847 };
    const input = { tabId: 42, clip, ref: 'e50', fullPage: true, labels: true, scale: 1 };
    expect(cleanScreenshotArgs(input)).toEqual({
      args: { tabId: 42, clip, labels: true, scale: 1 },
      mode: 'clip',
      ignored: ['fullPage', 'ref'],
    });
    expect(input.ref).toBe('e50');
    expect(cleanScreenshotArgs({ ref: 'ep50', fullPage: true })).toEqual({
      args: { fullPage: true },
      mode: 'fullPage',
      ignored: ['ref'],
    });
    expect(cleanScreenshotArgs({ ref: 'ep50', fullPage: false }).args.ref).toBe('ep50');
    expect(cleanScreenshotArgs({ scale: 1 }).mode).toBe('viewport');
  });

  it('accepts a screenshot scale from 1 to 4 and rejects it outside', () => {
    const clip = { x: 12, y: 24, width: 300, height: 140 };
    expect(ScreenshotArgsSchema.safeParse({ clip, scale: 2 }).success).toBe(true);
    expect(ScreenshotArgsSchema.safeParse({ clip: { ...clip, height: 0 }, scale: 2 }).success).toBe(false);
    expect(ScreenshotArgsSchema.safeParse({ clip: { width: 300, height: 140 }, scale: 2 }).success).toBe(false);
    expect(ScreenshotArgsSchema.safeParse({ ref: 'e1', scale: 3 }).success).toBe(true);
    expect(ScreenshotArgsSchema.safeParse({ fullPage: true, scale: 1 }).success).toBe(true);
    expect(ScreenshotArgsSchema.safeParse({ ref: 'e1', scale: 5 }).success).toBe(false);
    expect(ScreenshotArgsSchema.safeParse({ ref: 'e1', scale: 0.5 }).success).toBe(false);
  });

  it('names the two newer forms', () => {
    expect(isSelectorTarget({ selector: '#pay' })).toBe(true);
    expect(isSelectorTarget({ ref: 'e1' })).toBe(false);
    expect(isPointTarget({ x: 10, y: 20 })).toBe(true);
    expect(isPointTarget({ role: 'button' })).toBe(false);
  });
});

describe('catalogue', () => {
  it('has unique names and a JSON schema for every tool', () => {
    const names = TOOL_SPECS.map(t => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const spec of TOOL_SPECS) expect(argsJsonSchema(spec)).toHaveProperty('type', 'object');
  });

  it('lists only available tools, and capability tools only when enabled', () => {
    expect(listTools(new Set()).every(t => t.available && t.capability === 'core')).toBe(true);
    const human = toolSpec('ask_user')!;
    expect(listTools(new Set(['human'])).includes(human)).toBe(human.available);
  });

  it('marks tabs read-only only for list and select', () => {
    const tabs = toolSpec('tabs')!;
    expect(isReadOnly(tabs, { action: 'list' })).toBe(true);
    expect(isReadOnly(tabs, { action: 'open' })).toBe(false);
  });
});

describe('errors', () => {
  it('has a hint for every code', () => {
    for (const code of ERROR_CODES) expect(DEFAULT_HINTS[code]).toBeTruthy();
  });

  it('defaults to not delivered', () => {
    const error = new LayerError('NODE_DETACHED', 'gone');
    expect(error.toProtocol()).toEqual({
      code: 'NODE_DETACHED',
      message: 'gone',
      delivered: false,
      hint: DEFAULT_HINTS.NODE_DETACHED,
    });
  });

  it('never calls a retry safe once input was delivered', () => {
    expect(new LayerError('INTERCEPTED', 'cancelled').hint).toMatch(/retrying is safe/);
    for (const delivered of [true, 'unknown'] as const) {
      const hint = new LayerError('INTERCEPTED', 'part way', { delivered }).hint;
      expect(hint).not.toMatch(/retrying is safe/);
      expect(hint).toMatch(/reached the page/);
    }
    expect(new LayerError('INTERCEPTED', 'part way', { delivered: true, hint: 'given' }).hint).toBe('given');
  });

  it('gives the hint of a code for a delivery, for a wrapper that changes the delivery (fill_form)', () => {
    expect(hintFor('INTERCEPTED', false)).toBe(DEFAULT_HINTS.INTERCEPTED);
    expect(hintFor('INTERCEPTED', true)).toBe(DELIVERED_HINTS.INTERCEPTED);
    expect(hintFor('USER_DECLINED', true)).toBe(DEFAULT_HINTS.USER_DECLINED);
  });
});

it('bounds input choices while keeping older calls valid', () => {
  const schema = toolSpec('ask_user')!.args;
  const ask = { kind: 'input', message: 'Which?' };
  expect(schema.parse(ask)).toMatchObject({ multiple: false });
  const option = { label: 'Blue', description: 'Sky' };
  expect(schema.parse({ ...ask, header: 'Palette', options: [option], multiple: true })).toMatchObject({
    options: [option],
    multiple: true,
  });
  for (const options of [
    [],
    Array(7).fill(option),
    [{ label: '' }],
    [{ label: ' '.repeat(5) }],
    [{ label: 'x'.repeat(81) }],
    [{ ...option, description: '' }],
    [{ ...option, description: 'x'.repeat(201) }],
  ])
    expect(schema.safeParse({ ...ask, options }).success).toBe(false);
  for (const header of ['', 'x'.repeat(61)]) expect(schema.safeParse({ ...ask, header }).success).toBe(false);
});
