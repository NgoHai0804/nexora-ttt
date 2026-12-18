// The side panel. A view: it draws the worker's events and sends commands; it holds no state a run depends on, and it
// never reads the conversation stores.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { capabilityOf, DEFAULT_SETTINGS, keysStorage, providersStorage, settingsStorage } from '@src/store/settings';
import type { ProviderConfig } from '@src/store/settings';
import type { LivePair, ModelRef, PermissionMode } from '@src/store/types';
import { makePair } from '@src/llm/profiles';
import type { ReasoningEffort } from '@src/llm/catalogue';
import { useStorage } from '@src/ui/hooks';
import { setLanguage, t, useLanguage } from '@src/ui/i18n';
import { applyFont, applyTheme } from '@src/ui/theme';
import { PanelClient, currentTabId, panelTabId } from './client';
import { Composer, pickModel, sameModel } from './Composer';
import type { LauncherItem, ModelChoice, PendingFile } from './Composer';
import { attachmentKind, MAX_FILE, MAX_FILES } from '@src/store/attachments';
import { voiceLanguage, voiceSetup } from '@src/ui/voice';
import { transcribeAudio } from '@src/llm/transcribe';
import { newId, putBlob } from '@src/store/conversations';
import { INITIAL, isActive, reduce } from './state';
import { Transcript } from './Transcript';
import { HistoryDrawer } from './History';
import { Cards, containsCardNumber } from './Cards';
import { NoticeCard } from './NoticeCard';
import { WhatsNewCard, useWhatsNew } from './WhatsNewCard';
import { ControlledPages } from './ControlledPages';
import { QueueList, RunBar } from './RunControls';
import type { MessageKey } from '@src/ui/i18n';
import type { PanelCommand } from '@src/ui/protocol';
import en from '@src/ui/locales/en.json';
import { installTestHook } from './test-hook';
import { useLauncherShortcuts } from '@src/ui/skills';
import type { LauncherShortcut } from '@src/ui/skills';
import { AutoNotice } from '@src/ui/auto-notice';
import { allGranted, requestOptionalPermissions, useGrantedPermissions } from '@src/ui/optional-permissions';
import {
  ChevronIcon,
  GlobeIcon,
  HistoryIcon,
  InfoIcon,
  ListIcon,
  LogoMark,
  NewChatIcon,
  SettingsIcon,
  StarIcon,
} from '@src/ui/icons';
import { IconButton } from '@src/ui/kit';

const NO_PROVIDERS: ProviderConfig[] = [];
const NO_KEYS: Record<string, string> = {};

/** How often the pages frame asks for the tab list again, so a new or closed tab shows even if an event was missed. */
const TAB_SYNC_MS = 4000;

/** The starters a new conversation offers when no shortcut is pinned: a short label and the text it sends. */
const STARTERS = [
  { icon: InfoIcon, label: 'panel.starter.explain', text: 'panel.starter.explainText' },
  { icon: ListIcon, label: 'panel.starter.summarize', text: 'panel.starter.summarizeText' },
  { icon: GlobeIcon, label: 'panel.starter.news', text: 'panel.starter.newsText' },
] as const;

/**
 * Brings a conversation's own tab to the front with its panel open. `sidePanel.open` needs the user's gesture, so it is
 * called before any await; the conversation's panel is already enabled on its tabs.
 */
function showTab(tabId: number): void {
  void chrome.sidePanel.setOptions({ path: 'sidepanel.html', enabled: true });
  chrome.sidePanel.open({ tabId }).catch(() => undefined);
  void chrome.tabs
    .update(tabId, { active: true })
    .then(tab => (tab ? chrome.windows.update(tab.windowId, { focused: true }) : undefined))
    .catch(() => undefined);
}

/** Saves text as a file from the panel, through an anchor's download. */
function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  useLanguage();
  const settings = useStorage(settingsStorage, DEFAULT_SETTINGS);
  const providers = useStorage(providersStorage, NO_PROVIDERS);
  // The no-model card waits for the providers to be read, so it does not flash while the panel opens.
  const providersRead = useSyncExternalStore(providersStorage.subscribe, () => providersStorage.getSnapshot() !== null);
  const apiKeys = useStorage(keysStorage, NO_KEYS);
  const grantedPermissions = useGrantedPermissions();
  const whatsNew = useWhatsNew();
  // Voice input: the panel sends the recording to the chosen voice model's provider, with its key.
  const voice = voiceSetup(settings, providers, apiKeys);
  const transcribe = voice
    ? (audio: Uint8Array) => {
        client?.send({ type: 'voice-used' });
        return transcribeAudio(voice, audio, { language: voiceLanguage(settings.dictationLanguage) });
      }
    : null;
  const [client, setClient] = useState<PanelClient | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [state, dispatch] = useReducer(reduce, INITIAL);
  // Mode, model and effort chosen before the first message of a new conversation.
  const [draftMode, setDraftMode] = useState<PermissionMode | null>(null);
  const [draftPair, setDraftPair] = useState<LivePair | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const shortcuts = useLauncherShortcuts();
  const [autoNotice, setAutoNotice] = useState(false);
  /** A message held back because it looks like a card number. */
  const [held, setHeld] = useState<string | null>(null);
  const [confirmNewChat, setConfirmNewChat] = useState(false);
  /** Text to put back into the composer: queued messages returned on Stop, or one taken back to edit. */
  const [draft, setDraft] = useState('');
  /** Files attached to the next message, already in the blob store. */
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  /** Bumps when a screenshot arrives, to replay the capture flash in the composer. */
  const [shot, setShot] = useState(0);
  // Selections arrive from the context menu as quote chips for the next message.
  const [quotes, setQuotes] = useState<Array<{ text: string; url: string; title: string }>>([]);
  const quotesTaken = useRef(0);
  useEffect(() => {
    const fresh = state.selections.slice(quotesTaken.current);
    quotesTaken.current = state.selections.length;
    if (fresh.length) setQuotes(current => [...current, ...fresh]);
  }, [state.selections]);
  // A screenshot of the tab arrives from the worker as a file for the next message.
  const taken = useRef(0);
  useEffect(() => {
    const fresh = state.attached.slice(taken.current);
    taken.current = state.attached.length;
    if (fresh.some(f => f.ref.mimeType?.startsWith('image/'))) setShot(n => n + 1);
    // Never past the cap, even when a screenshot arrives after other files filled the message.
    if (fresh.length) setFiles(current => [...current, ...fresh].slice(0, MAX_FILES));
  }, [state.attached]);
  const clearFiles = () => {
    for (const f of files) if (f.preview) URL.revokeObjectURL(f.preview);
    setFiles([]);
    setAttachError(null);
  };
  /**
   * The panel writes an attached file to the blob store itself, since a port carries JSON, and sends its id; the
   * worker checks it again and moves it to the conversation when the message is sent.
   */
  const attach = async (list: File[]) => {
    setAttachError(null);
    let room = MAX_FILES - files.length;
    for (const file of list) {
      if (room <= 0) {
        setAttachError(t('composer.attachFull', { count: MAX_FILES }));
        break;
      }
      const kind = attachmentKind(file.name, file.type);
      if ('refused' in kind) {
        setAttachError(t(`attach.refused.${kind.reason}`, { name: file.name }));
        continue;
      }
      if (file.size > MAX_FILE) {
        setAttachError(t('composer.attachTooLarge', { name: file.name }));
        continue;
      }
      const ref = { id: newId(), name: file.name || 'pasted-image.png', mimeType: file.type, size: file.size };
      try {
        await putBlob({ ...ref, conversationId: '', data: file, createdAt: new Date().toISOString() });
      } catch {
        setAttachError(t('composer.attachFailed', { name: file.name }));
        continue;
      }
      room--;
      // Two drops at once each counted the chips before either was added: the cap holds here too.
      setFiles(current =>
        [...current, { ref, ...(kind.kind === 'image' ? { preview: URL.createObjectURL(file) } : {}) }].slice(
          0,
          MAX_FILES,
        ),
      );
    }
  };
  useEffect(() => {
    if (state.returned.length) setDraft(state.returned.map(q => q.text).join('\n'));
  }, [state.returned]);
  const queryHistory = useCallback((query: string) => client?.send({ type: 'history', query }), [client]);

  useEffect(() => void setLanguage(settings.uiLanguage), [settings.uiLanguage]);
  useEffect(() => applyTheme(settings.theme), [settings.theme]);
  useEffect(() => applyFont(settings.fontSize), [settings.fontSize]);

  useEffect(() => {
    let created: PanelClient | null = null;
    panelTabId()
      .then(tabId => {
        installTestHook(tabId);
        created = new PanelClient(tabId);
        created.onEvent(event => {
          // An export arrives as Markdown for this panel, and is saved as a file.
          if (event.type === 'export') downloadText(event.filename, event.markdown);
          dispatch(event);
        });
        created.subscribe();
        setClient(created);
      })
      .catch(error => setFailure(String(error)));
    return () => {
      created?.close();
    };
  }, []);

  // The pages frame stays in sync as tabs come and go: besides the worker's events, it asks for the list on a timer.
  useEffect(() => {
    if (!client) return;
    const timer = setInterval(() => client.send({ type: 'sync-tabs' }), TAB_SYNC_MS);
    return () => clearInterval(timer);
  }, [client]);

  const models: ModelChoice[] = useMemo(
    () =>
      providers.flatMap(p =>
        p.models
          .filter(m => !m.noToolCalling)
          .map(m => {
            const ref = { providerId: p.id, model: m.name };
            return { ref, label: `${m.name} · ${p.name}`, name: m.name, capability: capabilityOf(providers, ref) };
          }),
      ),
    [providers],
  );

  const conversation = state.conversation;
  const mode: PermissionMode = conversation?.mode ?? draftMode ?? settings.defaultMode;
  // The conversation's live pair, the draft of a new chat, or one made from the settings. A model that is no longer
  // configured falls back to the default model, then to the first one there is.
  const fallback = pickModel(models, settings.defaultModel);
  const made = fallback ? makePair(fallback, settings.reasoning, capabilityOf(providers, fallback)) : null;
  const pair = state.live ?? (!state.conversationId ? draftPair : null) ?? made;
  // A new chat makes its pair once, when the settings and providers are read, and holds it as its draft until the first
  // message, even if another tab changes the defaults meanwhile.
  const settingsRead = useSyncExternalStore(settingsStorage.subscribe, () => settingsStorage.getSnapshot() !== null);
  useEffect(() => {
    if (state.conversationId) setDraftPair(null);
    else if (!draftPair && made && settingsRead && providersRead) setDraftPair(made);
  }, [state.conversationId, draftPair, made, settingsRead, providersRead]);
  const model = pickModel(models, pair?.model, settings.defaultModel);
  const reasoning: ReasoningEffort = pair?.reasoning ?? 'none';
  /** A model or effort chosen in the picker: the conversation's, or the draft's; the latest is the default too. */
  const choose = (next: LivePair) => {
    if (state.conversationId) {
      client?.send({ type: 'set-model', conversationId: state.conversationId, ...next });
      return;
    }
    setDraftPair(next);
    void settingsStorage.set(s => ({ ...s, defaultModel: next.model, reasoning: next.reasoning }));
  };
  const active = isActive(state.status);
  const startRun = (command: PanelCommand) => {
    client?.send(command);
  };
  const history = state.entries.filter(e => e.kind === 'user').map(e => (e as { text: string }).text);

  /**
   * The mode for this conversation, or the next one; the latest choice is the default for new conversations too. The
   * first switch to Auto explains it once.
   */
  const changeMode = (next: PermissionMode) => {
    if (next === 'auto' && !settings.autoNoticeShown) setAutoNotice(true);
    if (state.conversationId) {
      client?.send({ type: 'set-mode', conversationId: state.conversationId, mode: next });
      return;
    }
    setDraftMode(next);
    void settingsStorage.set(s => ({ ...s, defaultMode: next }));
  };
  const keys = useRef({ changeMode, mode });
  keys.current = { changeMode, mode };

  // The panel's keys. Esc stops the run; a focused write card, the launcher, a menu or a dialog takes it first.
  // Ctrl/Cmd+/ focuses the input, and Ctrl/Cmd+Shift+P switches the mode.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.shiftKey && e.key === '/') {
        e.preventDefault();
        document.querySelector<HTMLTextAreaElement>('#nb-composer-input')?.focus();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        keys.current.changeMode(keys.current.mode === 'ask' ? 'auto' : 'ask');
        return;
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]') || document.activeElement?.closest('[role="menu"]')) return;
      if (isActive(state.status) && state.conversationId && client) {
        client.send({ type: 'stop', conversationId: state.conversationId });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [state.status, state.conversationId, client]);

  const newChat = (confirmed = false) => {
    if (isActive(state.status) && !confirmed) {
      setConfirmNewChat(true);
      return;
    }
    setConfirmNewChat(false);
    setDraftMode(null);
    setDraftPair(null);
    if (client) client.send({ type: 'new-chat', tabId: client.tabId });
  };

  /**
   * Sends what the composer holds with `text`. A shortcut adds its start page, mode and model; a skill adds its
   * instructions, sent with the user's words. While the agent works, the text joins the queue and the start page is not
   * opened.
   */
  const sendMessage = (
    text: string,
    extra: {
      mode?: PermissionMode;
      model?: ModelRef;
      startUrl?: string;
      shortcut?: true;
      skill?: string;
      skillBody?: string;
    } = {},
  ): void => {
    if (!client) return;
    // `/compact` compacts the conversation now, or at the next turn boundary of a run.
    if (text.trim() === '/compact') {
      if (state.conversationId) client.send({ type: 'compact', conversationId: state.conversationId });
      return;
    }
    if (text.trim() === '/new') return newChat();
    if (active && state.conversationId) {
      // A skill queued while the agent works goes in as one message: its instructions, then the user's words.
      const queued = extra.skillBody ? [extra.skillBody, text].filter(Boolean).join('\n\n') : text;
      client.send({
        type: 'queue',
        conversationId: state.conversationId,
        id: crypto.randomUUID(),
        text: queued,
        attachments: [],
        context: [],
      });
      return;
    }
    if (held !== text && containsCardNumber(text)) {
      setHeld(text);
      return;
    }
    setHeld(null);
    const chosenModel = extra.model && models.some(m => sameModel(m.ref, extra.model)) ? extra.model : model;
    startRun({
      type: 'send',
      tabId: client.tabId,
      conversationId: state.conversationId,
      text,
      attachments: files.map(f => f.ref),
      context: [...quotes.map(q => ({ kind: 'selection' as const, ...q }))],
      mode: extra.mode ?? mode,
      model: chosenModel,
      reasoning,
      ...(extra.startUrl ? { startUrl: extra.startUrl } : {}),
      ...(extra.shortcut ? { shortcut: true as const } : {}),
      ...(extra.skill ? { skill: extra.skill } : {}),
      ...(extra.skillBody ? { skillBody: extra.skillBody } : {}),
    });
    setQuotes([]);
    clearFiles();
  };

  const runShortcut = (s: LauncherShortcut) => {
    if (!model) return;
    if (!active && s.mode === 'auto' && mode !== 'auto' && !settings.autoNoticeShown) setAutoNotice(true);
    sendMessage(s.text, active ? {} : { mode: s.mode, model: s.model, startUrl: s.startUrl, shortcut: true });
  };

  const onLaunch = (item: LauncherItem) => {
    if (item.kind === 'shortcut') runShortcut(item.shortcut);
    else sendMessage(`/${item.command}`);
  };

  if (failure) return <p className="p-4 text-sm text-red-700 dark:text-red-300">{failure}</p>;
  // The quick start below the greeting: at most three pinned shortcuts, or the fixed starters.
  const pinned = shortcuts.filter(s => s.pinned).slice(0, 3);
  const starters = pinned.length
    ? pinned.map(s => ({
        icon: StarIcon,
        key: s.id,
        label: s.description || `/${s.name}`,
        title: s.text,
        run: () => runShortcut(s),
      }))
    : STARTERS.map(s => ({
        icon: s.icon,
        key: s.label,
        label: t(s.label),
        title: t(s.text),
        run: () => sendMessage(t(s.text)),
      }));
  const empty = !state.entries.length && !state.streaming;

  return (
    <div className={`flex h-full flex-col${empty && state.loaded ? ' nb-start' : ''}`}>
      {/* The header has no field of its own, so it is part of the panel; a line under it only above a conversation. */}
      <header
        className={`flex items-center gap-1 border-b px-2 py-1.5 ${empty && state.loaded ? 'border-transparent' : 'border-nb-border/60'}`}>
        {/* The mark; not a link, so the panel has no link to an outside site. */}
        <span className="ml-1 flex shrink-0 text-nb-accent" aria-hidden="true">
          <LogoMark size={20} />
        </span>
        {/* The title is for screen readers only; the header shows the mark and three buttons. */}
        <h1 className="sr-only">{conversation?.title || t('panel.newChat')}</h1>
        <span className="flex-1" />
        <IconButton label={t('panel.newChat')} onClick={() => newChat(confirmNewChat)}>
          <NewChatIcon />
        </IconButton>
        {/* Recent tasks opens once the conversation in this tab stops; other tabs' panels are free. */}
        <IconButton
          label={t('history.title')}
          title={active ? t('history.busy') : undefined}
          disabled={active}
          onClick={() => setHistoryOpen(true)}>
          <HistoryIcon />
        </IconButton>
        <IconButton label={t('panel.settings')} onClick={() => void chrome.runtime.openOptionsPage()}>
          <SettingsIcon />
        </IconButton>
      </header>
      {confirmNewChat ? (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <span className="flex-1">{t('panel.newChatRunning')}</span>
          <button type="button" className="underline" onClick={() => newChat(true)}>
            {t('panel.newChatConfirm')}
          </button>
          <button type="button" className="underline" onClick={() => setConfirmNewChat(false)}>
            {t('common.cancel')}
          </button>
        </div>
      ) : null}
      {!empty ? (
        <Transcript
          entries={state.entries}
          streaming={state.streaming}
          live={
            state.status === 'running' || state.status === 'awaiting_user'
              ? { startedAt: state.startedAt, waiting: state.status === 'awaiting_user' }
              : undefined
          }
          actions={
            state.conversationId && client
              ? {
                  idle: !active,
                  edit: (entryId, text) =>
                    startRun({ type: 'edit', conversationId: state.conversationId!, entryId, text }),
                  restart: entryId => startRun({ type: 'restart', conversationId: state.conversationId!, entryId }),
                  retry: () => startRun({ type: 'retry', conversationId: state.conversationId! }),
                }
              : undefined
          }
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="m-auto flex w-full max-w-sm shrink-0 flex-col items-center px-5 py-6 text-center">
            {state.loaded ? (
              <>
                <LogoMark size={52} className="mb-4 drop-shadow-sm" />
                <p className="text-[1.5rem] font-medium leading-tight tracking-tight text-nb-fg">{t('panel.empty')}</p>
              </>
            ) : (
              <p className="text-sm text-nb-muted">{t('panel.loading')}</p>
            )}
            {state.loaded && models.length > 0 && !whatsNew ? (
              <ul className="mt-6 flex w-full max-w-[21rem] flex-col gap-2" aria-label={t('panel.starters')}>
                {starters.map(({ key, icon: Icon, title, label, run }) => (
                  <li key={key}>
                    <button
                      type="button"
                      title={title}
                      disabled={!model}
                      onClick={run}
                      className="group flex w-full items-center gap-3 rounded-xl border border-nb-border bg-nb-bg/80 px-3.5 py-3 text-left text-[0.9375rem] text-nb-fg transition-colors hover:border-nb-accent/60 hover:bg-nb-accent-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent disabled:opacity-40">
                      <Icon size={16} className="text-nb-link" />
                      <span className="min-w-0 flex-1 break-words">{label}</span>
                      <ChevronIcon size={14} className="text-nb-muted/60 group-hover:text-nb-link" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      )}
      <HistoryDrawer
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        items={state.history}
        currentId={state.conversationId}
        onQuery={queryHistory}
        onOpen={id => {
          setHistoryOpen(false);
          if (!client) return;
          // A conversation with tabs in this session is shown in its own tab, not copied here (the worker sets that
          // tab's panel back to it); any other is only shown in this panel until the user takes it up.
          const tabs = state.history.find(item => item.id === id)?.tabs ?? [];
          if (tabs.length && !tabs.includes(client.tabId)) showTab(tabs[0]);
          client.send({ type: 'open', conversationId: id, tabId: client.tabId });
        }}
        onRename={(id, title) => client?.send({ type: 'rename', conversationId: id, title })}
        agentTabsOnEnd={settings.agentTabsOnEnd}
        onExport={id => client?.send({ type: 'export', conversationId: id })}
        onDelete={(id, closeAgentTabs, remember) => {
          if (remember) void settingsStorage.set(s => ({ ...s, agentTabsOnEnd: closeAgentTabs ? 'close' : 'keep' }));
          client?.send({ type: 'delete', conversationId: id, closeAgentTabs });
        }}
      />
      <div role="status" aria-live="polite" className="sr-only">
        {t(`status.${state.status}`)}
      </div>
      <Cards
        prompts={state.prompts}
        answer={(promptId, answer) => client?.send({ type: 'answer', promptId, answer })}
      />
      <RunBar
        status={state.status}
        onContinue={() => state.conversationId && startRun({ type: 'continue', conversationId: state.conversationId })}
        onResume={() => state.conversationId && startRun({ type: 'resume', conversationId: state.conversationId })}
      />
      <QueueList
        items={state.queue}
        onEdit={item => {
          if (!state.conversationId) return;
          client?.send({ type: 'unqueue', conversationId: state.conversationId, id: item.id });
          setDraft(item.text);
        }}
        onDelete={item =>
          state.conversationId && client?.send({ type: 'unqueue', conversationId: state.conversationId, id: item.id })
        }
      />
      <Composer
        active={active}
        mode={mode}
        model={model}
        models={models}
        noModel={providersRead && !models.length}
        history={history}
        notice={
          <>
            {/* The What's new card comes first; the notices below still show under it. */}
            {whatsNew ? <WhatsNewCard release={whatsNew} /> : null}
            {providersRead && !models.length ? (
              <NoticeCard
                title={t('composer.needModelTitle')}
                action={{
                  label: t('composer.setUpModel'),
                  run: () => void chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#providers') }),
                }}>
                {t('composer.needModel')}
              </NoticeCard>
            ) : null}
            {grantedPermissions && !allGranted(grantedPermissions) ? (
              <NoticeCard
                title={t('perm.features.title')}
                action={{
                  label: t('perm.features.allow'),
                  run: () => void requestOptionalPermissions(),
                }}>
                {t('perm.features.welcomeHint')}
              </NoticeCard>
            ) : null}
            {attachError ? (
              <p className="text-xs text-amber-700 dark:text-amber-300" role="alert">
                {attachError}
              </p>
            ) : autoNotice ? (
              <AutoNotice onDone={() => setAutoNotice(false)} />
            ) : held ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {t('composer.cardWarning')}{' '}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    const text = held;
                    setHeld(null);
                    if (client && text)
                      startRun({
                        type: 'send',
                        tabId: client.tabId,
                        conversationId: state.conversationId,
                        text,
                        attachments: [],
                        context: [],
                        mode,
                        model,
                        reasoning,
                      });
                  }}>
                  {t('composer.sendAnyway')}
                </button>
              </p>
            ) : state.error ? (
              <p className="text-xs text-red-700 dark:text-red-300">
                {state.error in en ? t(state.error as MessageKey) : state.error}
              </p>
            ) : null}
          </>
        }
        draft={draft}
        onDraftUsed={() => setDraft('')}
        onSend={(text, picked) =>
          sendMessage(text, picked ? { skill: picked.name, skillBody: picked.body, shortcut: true as const } : {})
        }
        shortcuts={shortcuts}
        onLaunch={onLaunch}
        files={files}
        onRemoveFile={id => {
          setFiles(current => current.filter(f => f.ref.id !== id));
          setAttachError(null);
        }}
        pages={
          <ControlledPages
            tabs={state.tabs}
            actingTabId={state.actingTabId}
            autoSwitch={settings.autoSwitch}
            onOpen={showTab}
            // A page can be opted in or out before the first message; the rule is kept and applies to the first run.
            onExclude={tabId =>
              client?.send({ type: 'exclude-tab', conversationId: state.conversationId ?? '', tabId })
            }
            onInclude={tabId =>
              client?.send({ type: 'include-tab', conversationId: state.conversationId ?? '', tabId })
            }
            onAutoSwitch={on => void settingsStorage.set(s => ({ ...s, autoSwitch: on }))}
          />
        }
        quotes={quotes}
        onRemoveQuote={index => setQuotes(current => current.filter((_, i) => i !== index))}
        transcribe={transcribe}
        onOpenSettings={section => void chrome.tabs.create({ url: chrome.runtime.getURL(`/options.html#${section}`) })}
        onAttach={list => void attach(list)}
        onScreenshot={() => {
          if (!client) return;
          // A new capture clears the error left by an earlier one, then aims at the tab the user is on now, not the one
          // the panel opened on.
          dispatch({ type: 'clear-error' });
          const panel = client;
          void currentTabId(panel.tabId)
            .catch(() => panel.tabId)
            .then(tabId => panel.send({ type: 'screenshot-tab', tabId, conversationId: state.conversationId }));
        }}
        shot={shot}
        onStop={() => state.conversationId && client?.send({ type: 'stop', conversationId: state.conversationId })}
        onMode={changeMode}
        reasoning={reasoning}
        onModel={next => choose({ model: next, reasoning })}
        onReasoning={next => model && choose({ model, reasoning: next })}
      />
    </div>
  );
}
