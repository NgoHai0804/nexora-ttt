// The remembered working tab: the panel asks for it at startup, so a worker restart does not switch back to the tab the
// agent was last in. A mark whose tab has since closed is dropped without an error.
import { describe, expect, it } from 'vitest';
import { WORKING_TAB_KEY, loadWorkingTab, saveWorkingTab } from '../working-tab';

const session = (data: Record<string, unknown> = {}) => ({
  data,
  get: async (key: string) => (key in data ? { [key]: data[key] } : {}),
  set: async (items: Record<string, unknown>) => void Object.assign(data, items),
});

describe('the remembered working tab', () => {
  it('keeps the key', () => {
    expect(WORKING_TAB_KEY).toBe('nexora.workingTab');
  });

  it('returns the stored tab while it is open', async () => {
    const store = session({ [WORKING_TAB_KEY]: 7 });
    expect(await loadWorkingTab(store, async () => ({ id: 7 }))).toBe(7);
  });

  it('drops a mark whose tab has closed', async () => {
    const store = session({ [WORKING_TAB_KEY]: 7 });
    expect(
      await loadWorkingTab(store, async () => {
        throw new Error('no such tab');
      }),
    ).toBe(null);
  });

  it('is null when nothing was stored', async () => {
    expect(await loadWorkingTab(session(), async () => ({}))).toBe(null);
  });

  it('writes the tab the agent is working in', async () => {
    const store = session();
    await saveWorkingTab(store, 12);
    expect(store.data[WORKING_TAB_KEY]).toBe(12);
  });
});
