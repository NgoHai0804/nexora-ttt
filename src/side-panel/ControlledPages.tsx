// The pages the agent controls, in a frame that folds away. One row per page: its icon, its title and its host. A row
// that is being acted on is marked; each controlled row switches to its tab and can be left to the user, and a row the
// user left out can be taken back (one button, two states, with a tooltip). The switch follows the agent from tab to
// tab. Chrome gives a favicon as either an https or a data:image URL.
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ScopeTab } from '@src/ui/protocol';
import { t } from '@src/ui/i18n';
import { Switch } from '@src/ui/components';
import { plain } from './Cards';
import { ChevronIcon, EyeIcon, EyeOffIcon, GlobeIcon } from '@src/ui/icons';

/** The host of a tab's URL, or '' when it has none (a not-yet-loaded page). */
function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

/** A page's favicon: Chrome gives an https URL or a data:image one; anything else (or none) falls back to the globe. */
function faviconOf(tab: ScopeTab): string | undefined {
  const url = tab.favIconUrl;
  return url && (/^https?:/.test(url) || /^data:image\//.test(url)) ? url : undefined;
}

/** A small tooltip above a control, shown while the pointer is over it or it has focus. */
function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="group relative inline-flex shrink-0">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full right-0 z-10 mb-1 hidden max-w-[220px] rounded-md border border-nb-border bg-nb-bg px-2 py-1 text-[0.6875rem] leading-snug text-nb-fg shadow-md group-focus-within:block group-hover:block">
        {label}
      </span>
    </span>
  );
}

export function ControlledPages({
  tabs,
  actingTabId,
  autoSwitch = true,
  defaultOpen = false,
  onOpen,
  onExclude,
  onInclude,
  onAutoSwitch,
}: {
  tabs: ScopeTab[];
  /** The tab the agent is acting on now. */
  actingTabId?: number | null;
  /** Whether the browser follows the agent; on by default, and absent hides the switch. */
  autoSwitch?: boolean;
  /** Whether the list starts open; it is folded away when the panel opens. */
  defaultOpen?: boolean;
  /** Switches to a page's tab; absent when the panel cannot open it. */
  onOpen?: (tabId: number) => void;
  /** Leaves a page to the user; absent when the panel cannot change control. */
  onExclude?: (tabId: number) => void;
  /** Takes a page back into the agent's control. */
  onInclude?: (tabId: number) => void;
  /** The auto-switch switch. */
  onAutoSwitch?: (on: boolean) => void;
}) {
  const controlled = tabs.filter(tab => !tab.excluded).length;
  const [open, setOpen] = useState(defaultOpen);
  if (!tabs.length) return null;
  return (
    <section
      aria-label={t('tabs.panel')}
      data-role="controlled-pages"
      className="rounded-xl border border-nb-border/70 bg-nb-bg text-xs shadow-sm">
      <button
        type="button"
        aria-label={t('tabs.panel')}
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-nb-muted transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent">
        <ChevronIcon size={14} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="font-medium">{t('tabs.panel')}</span>
        <span className="tabular-nums">{controlled}</span>
        {!open ? (
          // Folded away, the pages' icons line up beside the count (decorative: the bar itself opens the list).
          <span className="ml-1 flex min-w-0 items-center gap-1 overflow-hidden" aria-hidden="true">
            {tabs.map(tab => {
              const favicon = faviconOf(tab);
              return favicon ? (
                <img
                  key={tab.tabId}
                  src={favicon}
                  alt=""
                  className={`size-4 shrink-0${tab.excluded ? ' opacity-40' : ''}`}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <GlobeIcon key={tab.tabId} size={14} className="shrink-0 text-nb-muted" />
              );
            })}
          </span>
        ) : null}
      </button>
      {open ? (
        <>
          <ul className="flex flex-col gap-0.5 px-1 pb-1">
            {tabs.map(tab => {
              const title = plain(tab.title) || plain(tab.url);
              const host = hostOf(tab.url);
              const favicon = faviconOf(tab);
              const acting = !tab.excluded && tab.tabId === actingTabId;
              const takeBack = tab.excluded && tab.excludedReason === 'user' && !!onInclude;
              const leave = !tab.excluded && !!onExclude;
              return (
                <li
                  key={tab.tabId}
                  aria-current={acting ? 'true' : undefined}
                  className={`flex items-center gap-1 rounded-lg${acting ? ' bg-nb-accent/10' : ''}${
                    tab.excluded ? ' opacity-60' : ''
                  }`}>
                  <button
                    type="button"
                    aria-label={t('tabs.open', { title })}
                    disabled={tab.excluded}
                    onClick={() => onOpen?.(tab.tabId)}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-nb-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent disabled:cursor-default">
                    {favicon ? (
                      <img src={favicon} alt="" className="size-4 shrink-0" referrerPolicy="no-referrer" />
                    ) : (
                      <GlobeIcon size={14} className="shrink-0 text-nb-muted" />
                    )}
                    <span className={`min-w-0 flex-1 truncate ${tab.excluded ? 'text-nb-muted' : 'text-nb-fg'}`}>
                      {title}
                    </span>
                    {acting ? <span className="shrink-0 text-nb-accent">{t('tabs.acting')}</span> : null}
                    {tab.excluded ? (
                      <span className="shrink-0 text-nb-muted">
                        {t(tab.excludedReason === 'blocked' ? 'tabs.excluded.blocked' : 'tabs.excluded.user')}
                      </span>
                    ) : host ? (
                      <span className="shrink-0 truncate text-nb-muted">{host}</span>
                    ) : null}
                  </button>
                  {takeBack ? (
                    <Tip label={t('tabs.includeTip')}>
                      <button
                        type="button"
                        aria-label={t('tabs.include', { title })}
                        onClick={() => onInclude?.(tab.tabId)}
                        className="shrink-0 rounded-full p-1 text-emerald-600 transition-colors hover:bg-nb-surface hover:text-emerald-500">
                        <EyeIcon size={12} />
                      </button>
                    </Tip>
                  ) : leave ? (
                    <Tip label={t('tabs.excludeTip')}>
                      <button
                        type="button"
                        aria-label={t('tabs.exclude', { title })}
                        onClick={() => onExclude?.(tab.tabId)}
                        className="shrink-0 rounded-full p-1 text-amber-600 transition-colors hover:bg-nb-surface hover:text-amber-500">
                        <EyeOffIcon size={12} />
                      </button>
                    </Tip>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {onAutoSwitch ? (
            <div className="flex w-full items-center gap-2 rounded-b-xl border-t border-nb-border/50 px-2.5 py-1.5 text-nb-muted">
              <span className="min-w-0 flex-1">{t('tabs.autoSwitch')}</span>
              <Switch checked={!!autoSwitch} onChange={on => onAutoSwitch(on)} aria-label={t('tabs.autoSwitch')} />
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
