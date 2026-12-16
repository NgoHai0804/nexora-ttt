// The pages this conversation controls, in a frame that folds away. One row per page: its icon, its title and its host;
// clicking a row switches to that tab, and the × stops sharing it. Collapsed by default once there is more than one page,
// and folded the header shows the pages' icons in a row. Chrome gives a favicon as either an https or a data:image URL.
import { useState } from 'react';
import type { ScopeTab } from '@src/ui/protocol';
import { t } from '@src/ui/i18n';
import { plain } from './Cards';
import { ChevronIcon, CloseIcon, GlobeIcon } from '@src/ui/icons';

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

export function ControlledPages({
  tabs,
  onOpen,
  onUnshare,
}: {
  tabs: ScopeTab[];
  /** Switches to a page's tab; absent when the panel cannot open it. */
  onOpen?: (tabId: number) => void;
  /** Stops sharing the page; absent while the page is not in a group yet. */
  onUnshare?: (tabId: number) => void;
}) {
  const [open, setOpen] = useState(tabs.length <= 1);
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
        <span className="tabular-nums">{tabs.length}</span>
        {!open ? (
          // Folded away, the pages' icons line up beside the count (decorative: the bar itself opens the list).
          <span className="ml-1 flex min-w-0 items-center gap-1 overflow-hidden" aria-hidden="true">
            {tabs.map(tab => {
              const favicon = faviconOf(tab);
              return favicon ? (
                <img key={tab.tabId} src={favicon} alt="" className="size-4 shrink-0" referrerPolicy="no-referrer" />
              ) : (
                <GlobeIcon key={tab.tabId} size={14} className="shrink-0 text-nb-muted" />
              );
            })}
          </span>
        ) : null}
      </button>
      {open ? (
        <ul className="flex flex-col gap-0.5 px-1 pb-1">
          {tabs.map(tab => {
            const title = plain(tab.title) || plain(tab.url);
            const host = hostOf(tab.url);
            const favicon = faviconOf(tab);
            return (
              <li key={tab.tabId} className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={t('tabs.open', { title })}
                  onClick={() => onOpen?.(tab.tabId)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-nb-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent">
                  {favicon ? (
                    <img src={favicon} alt="" className="size-4 shrink-0" referrerPolicy="no-referrer" />
                  ) : (
                    <GlobeIcon size={14} className="shrink-0 text-nb-muted" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-nb-fg">{title}</span>
                  {host ? <span className="shrink-0 truncate text-nb-muted">{host}</span> : null}
                </button>
                {onUnshare ? (
                  <button
                    type="button"
                    aria-label={t('tabs.unshare', { title })}
                    onClick={() => onUnshare(tab.tabId)}
                    className="shrink-0 rounded-full p-1 text-nb-muted transition-colors hover:bg-nb-surface hover:text-nb-fg">
                    <CloseIcon size={12} />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
