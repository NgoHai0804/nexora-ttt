// The settings header's light "Saved" hint: settings write themselves, so this shows for a moment after a change is
// written, instead of a Save button. It watches the extension's own keys in local storage.
import { useEffect, useState } from 'react';
import { t } from '@src/ui/i18n';

export function SavedHint() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return;
      if (!Object.keys(changes).some(key => key.startsWith('nexora.'))) return;
      setShown(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setShown(false), 1500);
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => {
      chrome.storage.onChanged.removeListener(onChanged);
      if (timer) clearTimeout(timer);
    };
  }, []);
  return (
    <span
      role="status"
      aria-live="polite"
      className={`text-xs text-nb-muted transition-opacity duration-200 ${shown ? 'opacity-100' : 'opacity-0'}`}>
      {t('common.saved')}
    </span>
  );
}
