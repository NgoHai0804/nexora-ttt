// Result shapes of the protocol. Every result is plain JSON and carries a `text` rendering for a model.
import type { ProtocolError } from './errors';
import type { ConsoleLevel } from './schemas';

export type ModalKind = 'dialog' | 'file-chooser' | 'confirmation' | 'user-request';

export interface PendingModal {
  kind: ModalKind;
  detail: string;
}

export interface PageState {
  tabId: number;
  url: string;
  title: string;
  rev: number;
  changed: 'none' | 'diff' | 'full';
  snapshot?: string;
  /** With changed "diff": the edit script against revision `since` (runs of kept lines as counts). */
  diff?: { since: number; ops: Array<number | { add: string } | { remove: string }> };
}

export type Mechanism =
  'pointer' | 'keyboard' | 'insert-text' | 'set-value' | 'select-option' | 'file-input' | 'script';
export type SensitiveCategory = 'submit' | 'pay' | 'delete' | 'grant' | 'upload' | 'script';

/** How a target was named for an action; kept so nothing is substituted silently (invariant #4). */
export type TargetMechanism = 'ref' | 'semantic' | 'selector' | 'point';

export interface ActionReceipt {
  action: string;
  /** For example 'button "Delete" in row "INV-1042 Acme Corp"'. */
  target?: string;
  mechanism: Mechanism;
  /** The way the target was named (ref, semantic, selector or point), for every action on a target. */
  targetMechanism?: TargetMechanism;
  dispatched: boolean | 'unknown';
  /** False when the dispatch-time guard saw no event in the target's frame. */
  reachedTarget?: boolean;
  effect: { verdict: 'changed' | 'unattributable' | 'none'; signals: string[] };
  postcondition?: { status: 'met' | 'unmet' | 'not_checked'; detail?: string };
  navigation?: { url: string; kind: 'new-document' | 'same-document' };
  newTab?: { tabId: number; url: string; title?: string };
  sensitive?: SensitiveCategory;
  confirmedByUser?: boolean;
  /** How a write was allowed under a host write policy: by the user on a card, by the site's rule, or by Auto mode. */
  allowedBy?: 'user' | 'site-rule' | 'auto';
  /**
   * Downloads the page began during the action (`Page.downloadWillBegin`): reported, not held.
   * `name` is the suggested file name, `url` where it comes from.
   */
  downloads?: Array<{ name: string; url: string }>;
}

/**
 * The `details` of a `USER_STEP` error: what the user has to do, on which site.
 * `hasBrowserHandler` says, for a page's prompt dialog, whether Chrome can show the dialog to the user.
 */
export interface UserStepDetails {
  reason: 'pay' | 'grant' | 'secret' | 'prompt';
  target: string;
  site: string;
  hasBrowserHandler?: boolean;
}

export interface Result<T = unknown> {
  ok: boolean;
  error?: ProtocolError;
  receipt?: ActionReceipt;
  page?: PageState;
  /**
   * The page state that was asked for could not be read after the action. The action's receipt still stands: it
   * says what was dispatched.
   */
  pageError?: ProtocolError;
  pending?: PendingModal[];
  data?: T;
  /** Rendering of all the above for a model. Page-derived text sits inside an untrusted-content boundary. */
  text: string;
}

/** `data` of a snapshot result. */
export interface SnapshotData {
  status: 'complete' | 'partial';
  /** For observe "diff": the edit script against revision `since`, and the refs it added and removed. */
  diff?: {
    since: number;
    ops: Array<number | { add: string } | { remove: string }>;
    added: string[];
    removed: string[];
  };
  refs: number;
  frames: { captured: number; skipped: number; failed: number };
  notices: string[];
  captureMs: number;
}

export interface FindMatch {
  ref: string;
  line: string;
  tabId: number;
}

export interface ScreenshotData {
  mimeType: 'image/png';
  /** Base64 without the data: prefix. */
  base64: string;
  width: number;
  height: number;
  /** Image pixels per CSS pixel in the image (device scale times zoom); point targets use CSS pixels. */
  scale: number;
  /** Top-left of the image in page CSS pixels, for full-page and element shots. */
  origin: { x: number; y: number };
}

export interface TabInfo {
  tabId: number;
  url: string;
  title: string;
  active: boolean;
}

export interface OtherTabInfo {
  tabId: number;
  url: string;
  title: string;
  /** Why the tab is outside the session: blocked by its URL policy, or simply not shared. */
  reason: 'blocked' | 'not-in-session';
}

export interface TabsData {
  tabs: TabInfo[];
  activeTabId: number | null;
  /** Browser tabs that are not in this session, with why: do not act on them. */
  otherTabs?: OtherTabInfo[];
}

/** `data` of a console result: the messages, newest last, and how many older ones were left out. */
export interface ConsoleEntryData {
  level: ConsoleLevel;
  text: string;
  /** Epoch milliseconds. */
  at: number;
  url?: string;
  line?: number;
}

export interface ConsoleData {
  entries: ConsoleEntryData[];
  hidden: number;
}

/** One request in a network list. Headers are masked and only printed in the `body` view. */
export interface NetworkEntryData {
  requestId: string;
  method: string;
  /** Origin and path, without user information, query or fragment. */
  url: string;
  type?: string;
  status?: number;
  statusText?: string;
  mimeType?: string;
  /** Epoch milliseconds. */
  at: number;
  finished: boolean;
  failed?: boolean;
  errorText?: string;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
}

export interface NetworkData {
  requests: NetworkEntryData[];
  hidden: number;
}

export interface NetworkBodyData {
  requestId: string;
  url: string;
  mimeType: string;
  content: string;
  truncated: boolean;
}

/** One resource of the page. */
export interface ResourceEntryData {
  url: string;
  type: string;
  mimeType: string;
}

export interface ResourceTreeData {
  resources: ResourceEntryData[];
  hidden: number;
}

export interface ResourceContentData {
  url: string;
  mimeType: string;
  content: string;
  truncated: boolean;
}

export type ScriptWorld = 'main' | 'isolated';

/** `data` of a script result: what the page's JavaScript returned, bounded and safe to show. */
export interface ScriptData {
  world: ScriptWorld;
  /** The target frame's address, or '' for a frame with no address. */
  frameUrl: string;
  /** False when the script threw or was stopped at the time limit. */
  completed: boolean;
  /** The result parsed from JSON, when it could be parsed. */
  value?: unknown;
  /** The JSON text when it was cut, or could not be parsed. */
  text?: string;
  truncated?: boolean;
  /** What the serializer left out: functions, DOM nodes, cycles, depth, unreadable values. */
  omitted?: string[];
  exception?: { text: string; stack?: string; line?: number; column?: number };
  timedOut?: boolean;
  /** How long the script ran. */
  ms: number;
}
