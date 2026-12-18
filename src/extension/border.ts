// The page border: while a run works, a soft glow around each page of its conversation tells the user where the agent
// acts, and a cursor drawn where it acts, with the product's name below its tail, tells them what it touched. A pointer
// action moves the cursor to its target before the layer acts, so the page reacts with the pointer already on it. The
// worker puts two small functions into the top frame of those pages; they draw an element the layer does not see (on
// <html>, no pointer events, hidden from accessibility, its content in a closed shadow root). Both go away when the run
// stops working, fade out for the model's screenshots, and can be turned off in Settings.
import { settingsStorage } from '@src/store/settings';
import type { RunStatus } from '@src/store/types';

export type BorderState = 'on' | 'hidden' | 'off' | 'success';
type FlashCue = 'screenshot' | 'ring' | 'scan';

/**
 * What the page's cursor is labelled: the product's name for the one working there. It is its own string, not the
 * extension's `extName` in the browser's language, because the extension still carries the old name.
 */
export const CURSOR_LABEL = 'Nexora';

/**
 * Where the agent acted, in top-level viewport CSS pixels: where its cursor is drawn. `click` puts a ripple on the
 * point, for an action that clicked there (the cursor itself is drawn for a hover and a scroll too). The cursor glides
 * there first, and the ripple waits for the glide to land.
 */
export interface CursorMove {
  /** Viewport CSS pixels; both omitted means the viewport centre, for a cue with no point of its own (a tab switch). */
  x?: number;
  y?: number;
  click?: boolean;
  pauseBeforeClick?: boolean;
  field?: boolean;
  typing?: boolean;
  bounds?: { x: number; y: number; width: number; height: number };
}

export interface BorderPorts {
  /** The conversation a tab belongs to, if any. */
  conversationOf(tabId: number): Promise<string | null>;
  /** A conversation's tabs. */
  tabsOf(conversationId: string): Promise<number[]>;
  /** Every tab that belongs to a conversation. */
  scopedTabs(): Promise<number[]>;
  /** The Settings switch. */
  enabled(): Promise<boolean>;
  /** Runs `setBorder(state)` in the tab's top frame, or in one document of it; resolves when it has. */
  inject(tabId: number, state: BorderState, documentId?: string): Promise<void>;
  /** Runs `moveCursor(move)` in the tab's top frame. */
  cursor(tabId: number, move: CursorMove): Promise<boolean | void>;
  /** Runs `flashBorder()` in the tab's top frame: a brief brand ring around the page. */
  flash(tabId: number, cue?: FlashCue): Promise<void>;
}

/** How long a screenshot waits for the border to fade out; past it, the capture goes ahead. */
export const HIDE_WAIT_MS = 300;

export class PageBorder {
  /** Conversations whose run is working now. */
  #running = new Set<string>();
  /** Screenshots in progress, per tab. */
  #capturing = new Map<number, number>();
  /** The fade out of a tab with screenshots in progress: they all wait for the same one. */
  #hiding = new Map<number, Promise<void>>();
  /** The tabs whose page carries the border right now: the only ones the agent's cursor is drawn on. */
  #shown = new Set<number>();
  /** The tab the agent is acting on now: the only one that carries the border. */
  #acting: number | null = null;

  constructor(private readonly ports: BorderPorts) {}

  /** At worker start: no run is working yet, so no page keeps a border from before. */
  async start(): Promise<void> {
    for (const tabId of await this.ports.scopedTabs()) this.#send(tabId, 'off');
  }

  /** A run's status changed. Never waits on a page. */
  async status(conversationId: string, status: RunStatus): Promise<void> {
    if (status === 'running') this.#running.add(conversationId);
    else this.#running.delete(conversationId);
    // The border marks the tab the agent is acting on; when a run ends, no tab keeps it.
    if (status !== 'running') {
      this.#acting = null;
      for (const tabId of [...this.#shown]) this.#send(tabId, status === 'done' ? 'success' : 'off');
      return;
    }
    for (const tabId of await this.ports.tabsOf(conversationId)) await this.#apply(tabId);
  }

  /** The tab the agent is acting on now: the border moves to it and leaves the one before. */
  async acting(tabId: number): Promise<void> {
    if (this.#acting === tabId) return;
    const previous = this.#acting;
    this.#acting = tabId;
    if (previous !== null) await this.#apply(previous);
    await this.#apply(tabId);
  }

  /** Tabs joined or left a conversation. */
  async tabsChanged(added: number[], removed: number[]): Promise<void> {
    for (const tabId of added) await this.#apply(tabId);
    for (const tabId of removed) this.#send(tabId, 'off');
  }

  /** A new document committed in a tab's top frame (a back-forward cache restore included). */
  async committed(tabId: number, documentId?: string): Promise<void> {
    if (await this.#wanted(tabId)) this.#send(tabId, this.#capturing.get(tabId) ? 'hidden' : 'on', documentId);
  }

  /** The Settings switch changed. */
  async settingChanged(): Promise<void> {
    for (const tabId of await this.ports.scopedTabs()) await this.#apply(tabId);
  }

  /**
   * The agent's cursor, moved to where it acted, on a tab whose page carries the border. It resolves when the cursor has
   * arrived, so a pointer action can travel the cursor there before the layer acts; a page with a dialog open holds an
   * injection, which is why the caller bounds its wait.
   */
  async cursor(tabId: number, move: CursorMove): Promise<boolean | void> {
    await this.acting(tabId);
    if (!this.#shown.has(tabId)) return;
    return this.ports.cursor(tabId, move).catch(() => undefined);
  }

  /** A brief brand ring around a page that just had a screenshot, a scroll or a navigation. */
  async flash(tabId: number, cue?: FlashCue): Promise<void> {
    await this.acting(tabId);
    if (!this.#shown.has(tabId)) return;
    await this.ports.flash(tabId, cue).catch(() => undefined);
  }

  /**
   * A screenshot of a tab: the border fades out first, waiting at most HIDE_WAIT_MS, and comes back after. A tab with
   * no border is captured at once. Screenshots of one tab that overlap share one fade: a second 'hidden' would return
   * at once while the first is still fading.
   */
  async around<T>(tabId: number, capture: () => Promise<T>): Promise<T> {
    await this.acting(tabId);
    if (!(await this.#wanted(tabId))) return capture();
    const count = this.#capturing.get(tabId) ?? 0;
    this.#capturing.set(tabId, count + 1);
    if (!count) this.#hiding.set(tabId, this.#hide(tabId));
    try {
      await this.#hiding.get(tabId);
      return await capture();
    } finally {
      const left = (this.#capturing.get(tabId) ?? 1) - 1;
      if (left > 0) this.#capturing.set(tabId, left);
      else {
        this.#capturing.delete(tabId);
        this.#hiding.delete(tabId);
        void this.#apply(tabId);
      }
    }
  }

  async #hide(tabId: number): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      this.ports.inject(tabId, 'hidden').catch(() => undefined),
      new Promise<void>(resolve => (timer = setTimeout(resolve, HIDE_WAIT_MS))),
    ]);
    clearTimeout(timer);
  }

  async #wanted(tabId: number): Promise<boolean> {
    if (this.#acting !== tabId) return false;
    const conversationId = await this.ports.conversationOf(tabId);
    return conversationId !== null && this.#running.has(conversationId) && (await this.ports.enabled());
  }

  async #apply(tabId: number): Promise<void> {
    if (!(await this.#wanted(tabId))) return this.#send(tabId, 'off');
    if (!this.#capturing.get(tabId)) this.#send(tabId, 'on');
  }

  /** Started and not waited for: a page with a dialog open holds an injection until the dialog closes. */
  #send(tabId: number, state: BorderState, documentId?: string): void {
    // What a cursor move is allowed on: the border is on this page between this send and the one that takes it off.
    if (state === 'off' || state === 'success') this.#shown.delete(tabId);
    else this.#shown.add(tabId);
    void this.ports.inject(tabId, state, documentId).catch(() => undefined);
  }
}

/**
 * Runs in the page, in the extension's isolated world, passed whole to chrome.scripting.executeScript: it must not use
 * anything from outside its own body. It keeps its element on the isolated world's globalThis, which page script
 * cannot see, so later calls find it (a closed shadow root cannot be reached from its host).
 */
export function setBorder(state: BorderState, label?: string): Promise<void> | void {
  const KEY = '__nexoraBorder';
  type Border = {
    host: HTMLElement;
    glow: HTMLElement;
    cursor: HTMLElement;
    ripple: HTMLElement;
    rippleAnim?: Animation;
    /** The brief brand ring, played by flashBorder. */
    ring: HTMLElement;
    timer: ReturnType<typeof setInterval>;
    cleanup?: ReturnType<typeof setTimeout>;
    onHide: () => void;
    /** The state last set: a cursor move draws nothing while the border is hidden. */
    state: BorderState;
    /** Whether the cursor has ever been placed: until it has, nothing of it is shown. */
    placed?: boolean;
  };
  const g = globalThis as unknown as Record<string, Border | undefined>;
  const remove = () => {
    const b = g[KEY];
    if (!b) return;
    clearInterval(b.timer);
    clearTimeout(b.cleanup);
    removeEventListener('pagehide', b.onHide);
    b.host.remove();
    g[KEY] = undefined;
  };
  if (state === 'off') return remove();
  if (g[KEY]?.state === 'success') remove();
  if (state === 'success') {
    const current = g[KEY];
    if (!current || current.state !== 'on' || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return remove();
    current.state = 'success';
    current.cursor.style.opacity = '0';
    current.glow.style.opacity = '0';
    const pulse = document.createElement('div');
    pulse.style.cssText =
      'position:absolute;inset:0;box-shadow:inset 0 0 0 3px #34d399,inset 0 0 42px #10b98155;opacity:0';
    current.glow.after(pulse);
    pulse.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 480 });
    current.cleanup = setTimeout(remove, 500);
    return;
  }
  let b = g[KEY];
  if (!b || !b.host.isConnected) {
    remove();
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.setAttribute('data-nexora-border', '');
    host.style.cssText =
      'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647;display:block;contain:strict';
    const root = host.attachShadow({ mode: 'closed' });
    const blue = 'rgb(217 119 87 / 0.85)';
    const deep = 'rgb(168 78 49 / 0.85)';
    // The cursor's own colour, unlike the border's: it must stand out over both a light and a dark page.
    const accent = '#ff7a1a';
    const along = (side: string) => `linear-gradient(${side}, ${deep}, ${blue} 30%, ${blue} 70%, ${deep})`;
    root.innerHTML = `<style>
      .glow { position: absolute; inset: 0; transition: opacity 150ms ease; }
      .pulse { position: absolute; inset: 0; animation: breathe 2s ease-in-out infinite alternate; }
      @keyframes breathe { from { opacity: 0.6; } to { opacity: 1; } }
      @media (prefers-reduced-motion: reduce) { .pulse { animation: none; } }
      .edge { position: absolute; }
      .t, .b { left: 0; right: 0; height: 16px; background: ${along('to right')}; }
      .l, .r { top: 0; bottom: 0; width: 16px; background: ${along('to bottom')}; }
      .t { top: 0; mask-image: linear-gradient(to bottom, #000, transparent); }
      .b { bottom: 0; mask-image: linear-gradient(to top, #000, transparent); }
      .l { left: 0; mask-image: linear-gradient(to right, #000, transparent); }
      .r { right: 0; mask-image: linear-gradient(to left, #000, transparent); }
      .ring { position: absolute; inset: 0; opacity: 0; pointer-events: none; box-shadow: inset 0 0 0 3px rgb(255 122 26 / 0.9), inset 0 0 60px rgb(255 122 26 / 0.25); }
      .cursor { position: absolute; left: 0; top: 0; opacity: 0; transform: translate3d(50vw, 50vh, 0); transition: transform var(--travel, 380ms) cubic-bezier(0.32, 0.05, 0.2, 1), opacity 120ms linear; }
      .scan { position:absolute; top:0; left:0; width:100%; height:56px; opacity:0; background:linear-gradient(transparent, rgb(255 145 68 / .12)); border-bottom:1px solid rgb(255 145 68 / .65); }
      .focus { position:absolute; box-sizing:border-box; opacity:0; border:2px solid #ff8a35; border-radius:8px; box-shadow:0 0 0 1px #fff9, 0 0 12px #ff7a1a55; }
      .trail { position:absolute; left:-3px; top:-3px; width:6px; height:6px; border-radius:50%; background:#ff9c52; box-shadow:0 0 6px #ff7a1a; opacity:0; }
      .typing { position:absolute; left:21px; top:45px; width:28px; height:8px; border-radius:4px; opacity:0; background:radial-gradient(circle, #ff8a35 2px,transparent 3px) 0 0 / 9px 8px; filter:drop-shadow(0 1px 1px #0006); transform-origin:left; }
      .cursor svg { display: block; margin: -3px 0 0 -4px; filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.4)); }
      .name { position: absolute; left: 0; top: 0; transform: translate(18px, 24px); display: none; padding: 3px 8px; border-radius: 9999px; background: ${accent}; color: #1a1005; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size: 11px; font-weight: 700; line-height: 1.2; letter-spacing: 0.2px; white-space: nowrap; box-shadow: 0 1px 4px rgb(0 0 0 / 0.35); }
      .ripple { position: absolute; left: 0; top: 0; width: 40px; height: 40px; margin: -20px 0 0 -20px; border: 2px solid rgb(255 122 26 / 0.85); border-radius: 50%; background: rgb(255 122 26 / 0.18); opacity: 0; }
      @media (prefers-reduced-motion: reduce) { .cursor { transition: none; } }
    </style><div class="glow"><div class="pulse"><div class="edge t"></div><div class="edge b"></div><div class="edge l"></div><div class="edge r"></div></div><div class="ring"></div><div class="scan"></div><div class="focus"></div><i class="trail"></i><i class="trail"></i><i class="trail"></i></div><div class="cursor"><div class="typing"></div><div class="name"></div><div class="ripple"></div><svg width="30" height="30" viewBox="0 0 22 22"><path d="M3 1.4 L3 16.6 L7.5 12.5 L10.5 19.2 L13.3 17.9 L10.3 11.3 L16.4 10.9 Z" fill="${accent}" stroke="#111827" stroke-width="1.3" stroke-linejoin="round"/></svg></div>`;
    // The extension's name rides over the cursor's top left corner, so the page says who is acting there.
    const name = root.querySelector('.name') as HTMLElement;
    if (label) {
      name.textContent = label;
      name.style.display = 'block';
    }
    document.documentElement.appendChild(host);
    // A page kept in the back-forward cache keeps its DOM, and its timers wait: it must not keep a border.
    const onHide = () => remove();
    addEventListener('pagehide', onHide);
    // When the extension is updated, reloaded, turned off or removed, its id is gone, and the border goes with it.
    const timer = setInterval(() => {
      if (!globalThis.chrome?.runtime?.id) remove();
    }, 2000);
    b = {
      host,
      glow: root.querySelector('.glow') as HTMLElement,
      cursor: root.querySelector('.cursor') as HTMLElement,
      ripple: root.querySelector('.ripple') as HTMLElement,
      ring: root.querySelector('.ring') as HTMLElement,
      timer,
      onHide,
      state: 'on',
    };
    g[KEY] = b;
  }
  const glow = b.glow;
  b.state = state;
  // The cursor is the agent's: it is hidden with the border (a screenshot must not capture it) and shown again with it.
  b.cursor.style.opacity = state === 'on' && b.placed ? '1' : '0';
  if (state === 'on') {
    glow.style.opacity = '1';
    return;
  }
  if (glow.style.opacity === '0') return;
  // A hidden tab paints nothing until the capture, so the border can go at once.
  if (document.visibilityState === 'hidden') {
    glow.style.transition = 'none';
    glow.style.opacity = '0';
    return;
  }
  glow.style.transition = '';
  return new Promise<void>(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      // One frame so the faded state is painted before the capture.
      requestAnimationFrame(() => resolve());
    };
    glow.addEventListener('transitionend', finish, { once: true });
    setTimeout(finish, 200);
    glow.style.opacity = '0';
  });
}

/** Puts `setBorder(state, label)` into the top frame of a tab, or into one document of it. */
export async function injectBorder(tabId: number, state: BorderState, documentId?: string): Promise<void> {
  await chrome.scripting.executeScript({
    target: documentId ? { tabId, documentIds: [documentId] } : { tabId },
    func: setBorder,
    args: [state, CURSOR_LABEL],
    injectImmediately: true,
  });
}

/**
 * Runs in the page, in the extension's isolated world, passed whole to chrome.scripting.executeScript: it must not use
 * anything from outside its own body. It moves the cursor element the border owns; it creates nothing, so a page the
 * border left shows no cursor, and a page the border is hiding shows none until it comes back. It resolves when the
 * cursor has travelled to the point, so the call that put it there can wait for it, and a click's ripple starts when the
 * cursor lands rather than when the move is asked for: the pointer arrives before the page reacts.
 */
export async function moveCursor(move: CursorMove): Promise<boolean | void> {
  const KEY = '__nexoraBorder';
  type Border = {
    host: HTMLElement;
    cursor?: HTMLElement;
    ripple?: HTMLElement;
    rippleAnim?: Animation;
    /** The brief brand ring, played by flashBorder. */
    ring?: HTMLElement;
    state?: string;
    placed?: boolean;
    /** Where the cursor is: a move to the same place is no journey, and its click needs no wait. */
    last?: { x: number; y: number };
  };
  const g = globalThis as unknown as Record<string, Border | undefined>;
  const b = g[KEY];
  if (!b || !b.host.isConnected || !b.cursor || !b.ripple) return;
  const { cursor, ripple } = b;
  const x = move.x ?? innerWidth / 2;
  const y = move.y ?? innerHeight / 2;
  // Start the first click or fill at the viewport centre. Other cues appear directly at their first target.
  const placeDirectly = !b.placed && !move.pauseBeforeClick && !move.field;
  const from = b.last ?? { x: innerWidth / 2, y: innerHeight / 2 };
  const motion = b.state === 'on' && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const travelled = motion && !placeDirectly && (Math.abs(from.x - x) > 0.5 || Math.abs(from.y - y) > 0.5);
  // Nearby fields only need a short glide. Use the same duration for CSS and the fallback timer.
  const travel = move.field ? Math.min(190, Math.round(95 + Math.hypot(from.x - x, from.y - y) * 0.18)) : 380;
  if (motion && (travelled || move.field || move.pauseBeforeClick)) {
    const root = cursor.getRootNode() as ShadowRoot;
    const duration = travelled ? travel : 0;
    if (travelled) {
      root.querySelectorAll('.trail').forEach((dot, i) => {
        dot.getAnimations().forEach(a => a.cancel());
        dot.animate(
          [
            { transform: `translate3d(${from.x}px,${from.y}px,0)`, opacity: 0 },
            { opacity: 0.62 - i * 0.14, offset: 0.32 },
            { transform: `translate3d(${x}px,${y}px,0)`, opacity: 0 },
          ],
          { duration, delay: (i + 1) * 17, easing: 'cubic-bezier(0.32,0.05,0.2,1)' },
        );
      });
    }
    const focus = root.querySelector<HTMLElement>('.focus');
    if (focus && (move.pauseBeforeClick || move.field)) {
      const box = move.bounds ?? { x: x - 15, y: y - 15, width: 30, height: 30 };
      focus.getAnimations().forEach(a => a.cancel());
      Object.assign(focus.style, {
        left: box.x - 4 + 'px',
        top: box.y - 4 + 'px',
        width: box.width + 8 + 'px',
        height: box.height + 8 + 'px',
        borderRadius: move.bounds ? '8px' : '50%',
      });
      focus.animate([{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 0.85, offset: 0.7 }, { opacity: 0 }], {
        duration: duration + (move.field ? 360 : 420),
      });
    }
    const typing = cursor.querySelector('.typing');
    typing?.getAnimations().forEach(a => a.cancel());
    if (move.typing)
      typing?.animate(
        [
          { opacity: 1, transform: 'scaleX(0.3)' },
          { opacity: 1, transform: 'scaleX(1)' },
        ],
        { delay: duration, duration: 240, easing: 'steps(3)', iterations: 2 },
      );
  }
  if (travelled) cursor.style.setProperty('--travel', travel + 'ms');
  b.last = { x, y };
  b.placed = true;
  if (placeDirectly) cursor.style.transition = 'none';
  const arrived = travelled
    ? new Promise<void>(resolve => {
        let done = false;
        const finish = (event?: TransitionEvent) => {
          // The opacity transition ends sooner, and is not the journey.
          if (done || (event && event.propertyName !== 'transform')) return;
          done = true;
          clearTimeout(timer);
          cursor.removeEventListener('transitionend', finish);
          resolve();
        };
        cursor.addEventListener('transitionend', finish);
        // A hidden tab paints no transition: the action must not wait on one that never ends.
        const timer = setTimeout(() => finish(), travel + (move.field ? 80 : 250));
      })
    : Promise.resolve();
  cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  cursor.style.opacity = b.state === 'on' ? '1' : '0';
  if (placeDirectly) requestAnimationFrame(() => (cursor.style.transition = ''));
  await arrived;
  if (!motion) return;
  if (move.pauseBeforeClick) await new Promise(resolve => setTimeout(resolve, 180));
  if (!move.click) return true;
  // A click where the last click was must animate too: the earlier ripple is cancelled instead of restarting it with a
  // forced reflow of the page.
  b.rippleAnim?.cancel();
  b.rippleAnim = ripple.animate(
    [
      { opacity: 0.95, transform: 'scale(0.35)' },
      { opacity: 0, transform: 'scale(1.7)' },
    ],
    { duration: 420, easing: 'ease-out' },
  );
}

/**
 * Runs in the page, passed whole to chrome.scripting.executeScript: it plays a brief brand ring on the border the page
 * already carries; it creates nothing, so a page the border left shows nothing.
 */
export function flashBorder(cue: FlashCue): void {
  const KEY = '__nexoraBorder';
  const g = globalThis as unknown as Record<string, { host: HTMLElement; ring?: HTMLElement } | undefined>;
  const b = g[KEY];
  if (!b || !b.host.isConnected || !b.ring) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (cue === 'scan') {
    const scan = (b.ring.getRootNode() as ShadowRoot).querySelector('.scan');
    if (!scan || document.hidden || scan.getAnimations().length) return;
    scan.animate(
      [
        { transform: 'translateY(-100%)', opacity: 0 },
        { opacity: 0.9, offset: 0.18 },
        { opacity: 0.6, offset: 0.76 },
        { transform: 'translateY(100vh)', opacity: 0 },
      ],
      { duration: 780, easing: 'ease-in-out' },
    );
    return;
  }
  if (cue === 'screenshot') {
    b.ring.animate(
      [
        { opacity: 0, transform: 'scale(1)', backgroundColor: 'transparent' },
        { opacity: 1, transform: 'scale(0.982)', backgroundColor: 'rgb(255 255 255 / 0.18)', offset: 0.28 },
        { opacity: 0, transform: 'scale(1)', backgroundColor: 'transparent' },
      ],
      { duration: 480, easing: 'ease-out' },
    );
    return;
  }
  b.ring.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 600, easing: 'ease-out' });
}

/** Puts `moveCursor(move)` into the top frame of a tab. */
export async function injectCursor(tabId: number, move: CursorMove): Promise<boolean> {
  const [reply] = await chrome.scripting.executeScript({
    target: { tabId },
    func: moveCursor,
    args: [move],
    injectImmediately: true,
  });
  return reply?.result === true;
}

/** Runs `flashBorder()` in a tab's top frame: a brief brand ring around the page. */
export async function injectFlash(tabId: number, cue: FlashCue = 'ring'): Promise<void> {
  await chrome.scripting.executeScript({ target: { tabId }, func: flashBorder, args: [cue], injectImmediately: true });
}

/** New documents in a tab's top frame, and the Settings switch. Registered at worker start. */
export function listenForBorder(border: PageBorder): void {
  chrome.webNavigation.onCommitted.addListener(details => {
    if (details.frameId === 0) void border.committed(details.tabId, details.documentId).catch(() => undefined);
  });
  let enabled: boolean | undefined;
  settingsStorage.subscribe(() => {
    const next = settingsStorage.getSnapshot()?.pageBorder;
    if (next === undefined || next === enabled) return;
    const changed = enabled !== undefined;
    enabled = next;
    if (changed) void border.settingChanged().catch(() => undefined);
  });
  void settingsStorage.get().then(settings => (enabled ??= settings?.pageBorder));
}
