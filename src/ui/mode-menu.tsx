// The Ask/Auto mode menu, shared by the composer and Settings → General, built on the shared Dropdown.
import type { PermissionMode } from '@src/store/types';
import { Dropdown } from './kit';
import { t } from './i18n';
import { CheckIcon } from './icons';

const MODES: Array<{
  mode: PermissionMode;
  name: 'composer.modeAskShort' | 'composer.modeAutoShort';
  description: 'composer.modeAsk' | 'composer.modeAuto';
}> = [
  { mode: 'ask', name: 'composer.modeAskShort', description: 'composer.modeAsk' },
  { mode: 'auto', name: 'composer.modeAutoShort', description: 'composer.modeAuto' },
];

/**
 * The mode selector: the button shows the mode's short name, never cut (the model picker shrinks instead), and its menu
 * describes each mode. Auto is in the auto colour. The composer opens the menu upwards; Settings → General uses it for
 * the default mode, larger and opening downwards.
 */
export function ModeMenu({
  mode,
  onMode,
  label = t('composer.mode'),
  title,
  size = 'small',
  'aria-describedby': describedBy,
}: {
  mode: PermissionMode;
  onMode: (mode: PermissionMode) => void;
  /** The control's name, also its `data-label` for the checks. */
  label?: string;
  title?: string;
  /** 'small' in the composer, opening upwards; 'large' on the settings page, opening downwards. */
  size?: 'small' | 'large';
  'aria-describedby'?: string;
}) {
  const large = size === 'large';
  const current = MODES.find(m => m.mode === mode) ?? MODES[0];
  const shown = `${t(current.name)} (${t(current.description)})`;
  return (
    <div className="shrink-0">
      <Dropdown
        label={label}
        value={mode}
        aria-describedby={describedBy}
        // The visible name first, so a user who says "Auto" finds the button (WCAG 2.5.3), then what it means.
        ariaLabel={large ? `${label}: ${shown}` : t('composer.modeCurrent', { mode: shown })}
        buttonTitle={title}
        direction={large ? 'down' : 'up'}
        align={large ? 'right' : 'left'}
        buttonClassName={`flex items-center gap-1 whitespace-nowrap rounded-full border font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-nb-accent/40 ${large ? 'py-1.5 pl-3.5 pr-2.5 text-sm' : 'py-1 pl-2.5 pr-1.5 text-xs'} ${mode === 'auto' ? 'border-nb-auto/60 bg-nb-auto/10 text-nb-auto' : 'border-nb-border bg-nb-bg text-nb-fg'}`}
        menuClassName={large ? 'w-64 text-sm' : 'w-56 text-xs'}
        options={MODES.map(m => ({
          value: m.mode,
          label: t(m.name),
          description: t(m.description),
        }))}
        onSelect={next => onMode(next as PermissionMode)}
        renderButton={() => <span className={current.mode === 'auto' ? 'text-nb-auto' : ''}>{t(current.name)}</span>}
        renderItem={(option, checked) => (
          <>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={`font-medium ${option.value === 'auto' ? 'text-nb-auto' : 'text-nb-fg'}`}>
                {option.label}
              </span>
              <span className="text-nb-muted">{option.description}</span>
            </span>
            <CheckIcon size={large ? 16 : 14} className={checked ? 'text-nb-accent' : 'invisible'} />
          </>
        )}
      />
    </div>
  );
}
