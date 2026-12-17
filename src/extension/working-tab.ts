// The tab the agent last worked in, kept in chrome.storage.session so a worker restart knows where it was and does not
// switch back to it. These are small wrappers around session storage, kept apart from RunManager so they can be tested.
export const WORKING_TAB_KEY = 'nexora.workingTab';

/** The stored working tab, or null when none is kept or the tab it names has since closed. */
export async function loadWorkingTab(
  session: { get(key: string): Promise<Record<string, unknown>> },
  open: (tabId: number) => Promise<unknown>,
): Promise<number | null> {
  const stored = (await session.get(WORKING_TAB_KEY))[WORKING_TAB_KEY];
  if (typeof stored !== 'number') return null;
  const tab = await Promise.resolve()
    .then(() => open(stored))
    .catch(() => null);
  return tab ? stored : null;
}

/** Remembers the tab the agent is working in now. */
export async function saveWorkingTab(
  session: { set(items: Record<string, unknown>): Promise<void> },
  tabId: number,
): Promise<void> {
  await session.set({ [WORKING_TAB_KEY]: tabId });
}
