import { describe, expect, it, vi } from 'vitest';
import { createStorage } from '../storage';
import { mergeSettings, DEFAULT_SETTINGS } from '../settings';
import type { UiLanguage } from '../settings';

function fakeChromeStorage() {
  const data: Record<string, unknown> = {};
  const listeners: Array<(changes: Record<string, { newValue?: unknown }>) => void> = [];
  const area = {
    get: vi.fn(async (keys: string[]) => Object.fromEntries(keys.filter(k => k in data).map(k => [k, data[k]]))),
    set: vi.fn(async (items: Record<string, unknown>) => {
      Object.assign(data, items);
      const changes = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { newValue: v }]));
      listeners.forEach(l => l(changes));
    }),
    onChanged: { addListener: (l: (typeof listeners)[number]) => listeners.push(l) },
  };
  return { data, area };
}

describe('createStorage', () => {
  it('reads the fallback, writes, updates with a function and notifies', async () => {
    const { area, data } = fakeChromeStorage();
    vi.stubGlobal('chrome', { storage: { local: area } });
    const storage = createStorage('k', 1, { liveUpdate: true });
    expect(await storage.get()).toBe(1);
    const listener = vi.fn();
    storage.subscribe(listener);
    await storage.set(5);
    await storage.set(prev => prev + 1);
    expect(data.k).toBe(6);
    expect(storage.getSnapshot()).toBe(6);
    expect(listener).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('merges stored settings over the defaults', () => {
    expect(mergeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(mergeSettings({ turnCap: 7 }).turnCap).toBe(7);
    expect(mergeSettings({ turnCap: 7 }).defaultMode).toBe('ask');
    // A profile stored before the switch existed follows the agent, like a fresh one.
    expect(DEFAULT_SETTINGS.autoSwitch).toBe(true);
    expect(mergeSettings({ turnCap: 7 }).autoSwitch).toBe(true);
    expect(mergeSettings({ autoSwitch: false }).autoSwitch).toBe(false);
  });

  it('defaults the text size to 11 px and keeps any stored size in range', () => {
    expect(DEFAULT_SETTINGS.fontSize).toBe(11);
    expect(mergeSettings({ turnCap: 7 }).fontSize).toBe(11);
    expect(mergeSettings({ fontSize: 14 }).fontSize).toBe(14);
    // A value from before the setting (a ladder name) or out of range falls back into range.
    expect(mergeSettings({ fontSize: 'xl' }).fontSize).toBe(11);
    expect(mergeSettings({ fontSize: 99 }).fontSize).toBe(20);
    expect(mergeSettings({ fontSize: 3 }).fontSize).toBe(8);
  });

  it('accepts Vietnamese as a UI language', () => {
    const language: UiLanguage = 'vi';
    expect(mergeSettings({ uiLanguage: language }).uiLanguage).toBe('vi');
  });
});

describe('decideWrite: the mode and the site rule', () => {
  it.each([
    ['ask', undefined, 'ask'],
    ['auto', undefined, 'run'],
    ['ask', 'allow', 'run'],
    ['auto', 'allow', 'run'],
    ['ask', 'ask', 'ask'],
    ['auto', 'ask', 'ask'],
  ] as const)('mode %s, rule %s → %s', async (mode, rule, expected) => {
    const { decideWrite } = await import('../settings');
    expect(decideWrite(mode, rule)).toBe(expected);
  });
});
