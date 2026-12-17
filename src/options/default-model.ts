// Choosing the default model on Settings → Providers: the list of configured models and the value each carries. Kept as
// pure functions, apart from the page, so they can be tested.
import type { ProviderConfig } from '@src/store/settings';
import type { ModelRef } from '@src/store/types';

/** The models that may be the default: every configured model that passed the tool test, with its provider's name. */
export function defaultModelOptions(providers: ProviderConfig[]): Array<{ value: string; label: string }> {
  return providers.flatMap(p =>
    p.models.filter(m => !m.noToolCalling).map(m => ({ value: `${p.id}:${m.name}`, label: `${p.name} · ${m.name}` })),
  );
}

/** The value a control carries for a model, or '' for none. */
export function defaultModelValue(ref: ModelRef | null | undefined): string {
  return ref ? `${ref.providerId}:${ref.model}` : '';
}

/** The provider and model a value names, or null when it names none. */
export function defaultModelOf(value: string): ModelRef | null {
  const at = value.indexOf(':');
  return at < 0 ? null : { providerId: value.slice(0, at), model: value.slice(at + 1) };
}
