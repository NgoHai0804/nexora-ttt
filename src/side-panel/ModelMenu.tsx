// The composer's model picker: a Dropdown of the models with, under them, the reasoning effort as one row of pills.
import type { ReasoningEffort, ReasoningSupport } from '@src/llm/catalogue';
import type { ModelRef } from '@src/store/types';
import { Dropdown } from '@src/ui/kit';
import { t } from '@src/ui/i18n';

export interface ModelChoice {
  ref: ModelRef;
  /** The model's name and its provider's, as the menu lists it. */
  label: string;
  /** The model's name alone, for the button. */
  name: string;
  /** Whether the model reasons; absent when unknown. */
  capability?: ReasoningSupport;
}

const ALL: ReasoningEffort[] = ['none', 'low', 'medium', 'high'];

/**
 * The effort row for a model: no row for a model with no effort choice, Low to High for one that cannot stop reasoning,
 * all four otherwise. A value the row does not offer shows as Low, which is what is sent.
 */
export function effortRow(
  capability: ReasoningSupport | undefined,
  value: ReasoningEffort,
): { pills: ReasoningEffort[]; shown: ReasoningEffort } | null {
  if (capability === 'none') return null;
  const pills = capability === 'always' ? ALL.slice(1) : ALL;
  return { pills, shown: pills.includes(value) ? value : 'low' };
}

const sameRef = (a: ModelRef | null, b: ModelRef) => !!a && a.providerId === b.providerId && a.model === b.model;
/** A model's value for the checks: the provider id (a UUID, with no colon) and the model name. */
const valueOf = (ref: ModelRef) => `${ref.providerId}:${ref.model}`;

export function ModelMenu({
  models,
  model,
  reasoning,
  running,
  onModel,
  onReasoning,
}: {
  models: ModelChoice[];
  model: ModelRef | null;
  reasoning: ReasoningEffort;
  /** A run is active: a change applies when the next run starts. */
  running: boolean;
  onModel: (model: ModelRef) => void;
  onReasoning: (reasoning: ReasoningEffort) => void;
}) {
  const chosen = models.find(m => sameRef(model, m.ref));
  const row = chosen ? effortRow(chosen.capability, reasoning) : null;
  // The button names the effort for a model known to reason.
  const showEffort = !!row && (chosen?.capability === 'optional' || chosen?.capability === 'always');
  const name = chosen ? chosen.name : t(models.length ? 'composer.noModel' : 'composer.noModels');

  return (
    // Not positioned itself: the menu opens over the composer, from its left edge, so it fits a narrow panel.
    <div className="flex min-w-0 shrink-[2]">
      <Dropdown
        label={t('composer.model')}
        value={model ? valueOf(model) : ''}
        disabled={!models.length}
        direction="up"
        align="left"
        ariaLabel={`${t('composer.model')}: ${name}${showEffort && row ? ` · ${t(`reasoning.${row.shown}`)}` : ''}`}
        buttonClassName="flex min-w-0 max-w-full items-center gap-1 rounded-full border border-transparent px-2 py-1 text-xs text-nb-muted hover:border-nb-border hover:text-nb-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-nb-accent/40 disabled:hover:border-transparent disabled:hover:text-nb-muted"
        menuClassName="w-64 max-w-[calc(100%-1rem)] text-xs"
        tabToFooter
        options={models.map(m => ({ value: valueOf(m.ref), label: m.label }))}
        onSelect={value => {
          const picked = models.find(m => valueOf(m.ref) === value);
          if (picked && !sameRef(model, picked.ref)) onModel(picked.ref);
        }}
        renderButton={() => (
          <>
            <span className="min-w-0 truncate">{name}</span>
            {/* In a narrow panel the effort goes first, then the name is cut. */}
            {showEffort && row ? (
              <span className="shrink-0 whitespace-nowrap max-[340px]:hidden">· {t(`reasoning.${row.shown}`)}</span>
            ) : null}
          </>
        )}
        footer={row ? <EffortRow row={row} value={reasoning} onReasoning={onReasoning} running={running} /> : null}
      />
    </div>
  );
}

/** One row of pills, a radio group: the arrow keys move and choose within it. */
function EffortRow({
  row,
  value,
  running,
  onReasoning,
}: {
  row: { pills: ReasoningEffort[]; shown: ReasoningEffort };
  /** The stored effort, which may differ from the pill shown (None on a model that cannot stop shows Low). */
  value: ReasoningEffort;
  running: boolean;
  onReasoning: (reasoning: ReasoningEffort) => void;
}) {
  return (
    <div className="mt-1 flex flex-col gap-1.5 border-t border-nb-border px-3 pb-1.5 pt-2">
      <span id="nb-reasoning-label" className="text-nb-muted">
        {t('composer.reasoning')}
      </span>
      <div role="radiogroup" aria-labelledby="nb-reasoning-label" className="flex flex-wrap gap-1">
        {row.pills.map(p => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={p === row.shown}
            tabIndex={p === row.shown ? 0 : -1}
            data-value={p}
            onKeyDown={e => {
              const step =
                e.key === 'ArrowRight' || e.key === 'ArrowDown'
                  ? 1
                  : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                    ? -1
                    : 0;
              if (!step) return;
              e.preventDefault();
              e.stopPropagation();
              const group = e.currentTarget.parentElement;
              const next = row.pills[(row.pills.indexOf(row.shown) + step + row.pills.length) % row.pills.length];
              onReasoning(next);
              setTimeout(() => group?.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus());
            }}
            className={`flex-1 whitespace-nowrap rounded-full border px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-nb-accent/40 ${p === row.shown ? 'border-nb-accent bg-nb-accent/10 font-medium text-nb-fg' : 'border-nb-border text-nb-muted hover:text-nb-fg'}`}
            onClick={() => {
              if (p !== value) onReasoning(p);
            }}>
            {t(`reasoning.${p}`)}
          </button>
        ))}
      </div>
      {running ? <span className="text-nb-muted">{t('composer.reasoningNextRun')}</span> : null}
    </div>
  );
}
