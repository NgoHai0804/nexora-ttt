// The @ picker: the tabs of this window, filtered by what follows the @, each with its favicon. The list of pages this
// conversation controls lives in ControlledPages beside it.
import { useEffect, useState } from 'react';
import { t } from '@src/ui/i18n';
import { plain } from './Cards';
import { GlobeIcon } from '@src/ui/icons';

export function TabPicker({
  query,
  exclude,
  onPick,
}: {
  query: string;
  exclude: number[];
  onPick: (tab: { tabId: number; title: string }) => void;
}) {
  const [tabs, setTabs] = useState<chrome.tabs.Tab[]>([]);
  useEffect(() => {
    void chrome.tabs.query({ currentWindow: true }).then(setTabs);
  }, []);
  const q = query.toLowerCase();
  const shown = tabs.filter(
    tab =>
      tab.id !== undefined &&
      !exclude.includes(tab.id) &&
      /^https?:/.test(tab.url ?? '') &&
      (!q || `${tab.title} ${tab.url}`.toLowerCase().includes(q)),
  );
  return (
    <div
      role="listbox"
      aria-label={t('tabs.pick')}
      className="nb-pop max-h-48 overflow-y-auto rounded-xl border border-nb-border bg-nb-bg p-1 text-xs shadow-pop">
      {shown.length === 0 ? <p className="p-2 text-nb-muted">{t('tabs.none')}</p> : null}
      {shown.map(tab => (
        <button
          key={tab.id}
          type="button"
          role="option"
          aria-selected={false}
          aria-label={`${plain(tab.title)} ${plain(new URL(tab.url!).host)}`}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-nb-surface"
          onClick={() => onPick({ tabId: tab.id!, title: tab.title ?? '' })}>
          {tab.favIconUrl && /^https?:/.test(tab.favIconUrl) ? (
            <img src={tab.favIconUrl} alt="" className="size-4 shrink-0" referrerPolicy="no-referrer" />
          ) : (
            <GlobeIcon size={14} className="shrink-0 text-nb-muted" />
          )}
          <span className="truncate">{plain(tab.title)}</span>
          <span className="truncate text-nb-muted">{plain(new URL(tab.url!).host)}</span>
        </button>
      ))}
    </div>
  );
}
