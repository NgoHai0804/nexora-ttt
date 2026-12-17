// The default-model control on Settings → Providers: it lists every configured model (a custom provider included) and
// carries the chosen one as `providerId:model`.
import { describe, expect, it } from 'vitest';
import type { ProviderConfig } from '@src/store/settings';
import { defaultModelOf, defaultModelOptions, defaultModelValue } from '../default-model';

const provider = (over: Partial<ProviderConfig>): ProviderConfig => ({
  id: 'p1',
  kind: 'openai-compatible',
  name: 'Custom',
  models: [],
  ...over,
});

describe('the default model control', () => {
  it('lists every configured model, a custom provider with five of them included', () => {
    const providers = [
      provider({
        id: 'p1',
        name: 'Custom',
        models: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }, { name: 'e' }],
      }),
    ];
    const options = defaultModelOptions(providers);
    expect(options).toHaveLength(5);
    expect(options.map(o => o.value)).toEqual(['p1:a', 'p1:b', 'p1:c', 'p1:d', 'p1:e']);
    expect(options[0].label).toBe('Custom · a');
  });

  it('leaves out a model with no tool calling, as before', () => {
    const providers = [provider({ models: [{ name: 'ok' }, { name: 'no', noToolCalling: true }] })];
    expect(defaultModelOptions(providers).map(o => o.value)).toEqual(['p1:ok']);
  });

  it('round-trips a model to its value and back', () => {
    expect(defaultModelValue({ providerId: 'p1', model: 'a' })).toBe('p1:a');
    expect(defaultModelValue(null)).toBe('');
    expect(defaultModelOf('p1:a')).toEqual({ providerId: 'p1', model: 'a' });
    expect(defaultModelOf('')).toBe(null);
  });

  it('keeps a colon inside a model name', () => {
    expect(defaultModelOf('p1:gpt-4o:latest')).toEqual({ providerId: 'p1', model: 'gpt-4o:latest' });
  });
});
