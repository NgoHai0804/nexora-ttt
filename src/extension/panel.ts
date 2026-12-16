// The side panel is one shared surface: the manifest sets a default path, so every tab has it. `chrome.sidePanel.open`
// is accepted only inside the user's gesture, so it is called synchronously in the handler, before any await. Chrome has
// no close call: turning the panel off hides it on every tab of every window at once (the product's "close the toolbar").
export const PANEL_PATH = 'sidepanel.html';
const TEST_PANEL_PATH = 'testpanel.html';

/** Opens the panel on a tab. Must be called synchronously in a user gesture. */
export function openPanel(tabId: number, path: string = PANEL_PATH): void {
  if (path === PANEL_PATH) {
    // The shared panel: enabled globally, then opened on this tab.
    void chrome.sidePanel.setOptions({ path, enabled: true });
  } else {
    // The layer's test panel is a developer tool on one tab only, so it keeps a path of its own.
    void chrome.sidePanel.setOptions({ tabId, path, enabled: true });
  }
  chrome.sidePanel.open({ tabId }).catch(error => console.warn('[panel] open failed', error));
}

/** Closes the shared panel everywhere: turning it off hides it on every tab of every window. */
export function closePanels(): void {
  void chrome.sidePanel.setOptions({ enabled: false }).catch(() => undefined);
}

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => undefined);

chrome.action.onClicked.addListener(tab => {
  if (tab.id !== undefined) openPanel(tab.id);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (tab?.id === undefined) return;
  if (command === 'open-panel') openPanel(tab.id);
  // The layer's test panel is a developer tool; it has no button.
  if (command === 'open-test-panel') openPanel(tab.id, TEST_PANEL_PATH);
});
