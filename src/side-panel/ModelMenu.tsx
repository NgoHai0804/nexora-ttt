// The composer's model picker: a Dropdown of the models with, under them, the reasoning effort on a discrete slider.
import type { ReasoningEffort, ReasoningSupport } from '@src/llm/catalogue';
import type { ModelRef } from '@src/store/types';
import { useState } from 'react';
import { CheckIcon } from '@src/ui/icons';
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
    // Anchor the open list to the toolbar, independent of the truncated button width.
    <div className="flex min-w-0 shrink-[2] [&>div]:static">
      <Dropdown
        label={t('composer.model')}
        buttonTitle={name}
        value={model ? valueOf(model) : ''}
        disabled={!models.length}
        direction="up"
        align="left"
        ariaLabel={`${t('composer.model')}: ${name}${showEffort && row ? ` · ${t(`reasoning.${row.shown}`)}` : ''}`}
        buttonClassName="flex min-w-0 max-w-full items-center gap-1 rounded-full border border-transparent px-2 py-1 text-xs text-nb-muted hover:border-nb-border hover:text-nb-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-nb-accent/40 disabled:hover:border-transparent disabled:hover:text-nb-muted"
        menuClassName="w-full max-w-lg text-sm"
        renderItem={(option, checked) => (
          <>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.label}</span>
            <CheckIcon size={16} className={checked ? 'text-nb-accent' : 'invisible'} />
          </>
        )}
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
              <span className="nb-model-effort shrink-0 whitespace-nowrap max-[340px]:hidden">
                · {t(`reasoning.${row.shown}`)}
              </span>
            ) : null}
          </>
        )}
        footer={
          row && chosen ? (
            <EffortSlider
              key={valueOf(chosen.ref)}
              row={row}
              value={reasoning}
              onReasoning={onReasoning}
              running={running}
            />
          ) : null
        }
      />
    </div>
  );
}

function EffortSlider({
  row,
  value,
  running,
  onReasoning,
}: {
  row: NonNullable<ReturnType<typeof effortRow>>;
  value: ReasoningEffort;
  running: boolean;
  onReasoning: (effort: ReasoningEffort) => void;
}) {
  // Preview while dragging and persist only the final choice.
  const [drag, setDrag] = useState<number | null>(null);
  const levels = row.pills;
  const index = drag ?? levels.indexOf(row.shown);
  const label = t(`reasoning.${levels[index]}`);
  const fraction = index / (levels.length - 1);
  return (
    <div className="mt-1 border-t border-nb-border px-3 py-1 text-xs">
      <div className="nb-effort-row grid items-center gap-x-3">
        <span className="text-nb-muted">{t('composer.reasoning')}</span>
        <span className="text-right font-medium text-blue-600 dark:text-blue-400">{label}</span>
        <div className="relative h-7">
          <div
            aria-hidden
            className="absolute inset-x-2 top-1/2 h-1 -translate-y-1/2 rounded-full bg-black/15 dark:bg-white/20">
            <div className="h-full rounded-full bg-blue-500" style={{ width: fraction * 100 + '%' }} />
            {levels.map((level, i) => (
              <span
                key={level}
                style={{ left: (i / (levels.length - 1)) * 100 + '%' }}
                className={`absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${i <= index ? 'bg-blue-300' : 'bg-neutral-400'}`}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={levels.length - 1}
            step={1}
            value={index}
            data-levels={levels.join(' ')}
            aria-label={t('composer.reasoning')}
            aria-valuetext={label}
            className="nb-effort-slider absolute inset-0 size-full cursor-pointer appearance-none rounded-full bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nb-accent"
            onPointerDown={e => {
              if (e.button === 0) {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag(index);
              }
            }}
            onChange={e => {
              const next = e.currentTarget.valueAsNumber;
              if (drag !== null) setDrag(next);
              else onReasoning(levels[next]);
            }}
            onPointerUp={e => {
              if (drag === null) return;
              const next = levels[e.currentTarget.valueAsNumber];
              setDrag(null);
              if (next !== value) onReasoning(next);
            }}
            onClick={e => {
              // Choosing the already visible Low must also replace a stored None on always-on models.
              if (e.detail === 0 && value !== row.shown && e.currentTarget.valueAsNumber === levels.indexOf(row.shown))
                onReasoning(row.shown);
            }}
            onPointerCancel={() => setDrag(null)}
          />
        </div>
      </div>
      {running ? <div className="pb-1 text-nb-muted">{t('composer.reasoningNextRun')}</div> : null}
    </div>
  );
}
