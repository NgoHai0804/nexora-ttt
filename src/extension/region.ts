// The manual screenshot's region selector: an overlay injected into the page so the user drags the part to capture.
// `selectRegion` is passed whole to chrome.scripting.executeScript, so it must not use anything outside its own body.
// `injectRegion` runs it in a tab; `cropToBase64` crops the capture in the worker (no DOM there, an OffscreenCanvas).
export type Region = { x: number; y: number; width: number; height: number; dpr: number } | { full: true };

/**
 * Runs in the page: draws a dim overlay, the user drags a rectangle and releasing the mouse captures it at once, so no
 * Enter is needed; Esc cancels and "Full tab" keeps everything.
 */
export function selectRegion(): Promise<Region | null> {
  return new Promise(resolve => {
    const host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>
      .mask { position: absolute; inset: 0; background: rgb(0 0 0 / 0.25); cursor: crosshair; }
      .sel { position: absolute; box-sizing: border-box; border: 2px solid #ff7a1a; background: rgb(255 122 26 / 0.15); display: none; pointer-events: none; }
      .bar { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; align-items: center; padding: 6px 12px; border-radius: 9999px; background: #1a1005; color: #fff; font: 12px/1.4 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; white-space: nowrap; box-shadow: 0 2px 8px rgb(0 0 0 / 0.4); }
      .bar button { font: inherit; padding: 3px 10px; border-radius: 9999px; border: 1px solid rgb(255 255 255 / 0.35); background: rgb(255 255 255 / 0.1); color: #fff; cursor: pointer; }
      .bar button:hover { background: rgb(255 255 255 / 0.2); }
    </style>
    <div class="mask"></div><div class="sel"></div>
    <div class="bar"><span>Drag to select &middot; release to capture &middot; Esc to cancel</span><button data-full>Full tab</button><button data-cancel>Cancel</button></div>`;
    const mask = root.querySelector('.mask') as HTMLElement;
    const sel = root.querySelector('.sel') as HTMLElement;
    let start: { x: number; y: number } | null = null;
    let rect: { x: number; y: number; width: number; height: number } | null = null;
    const draw = () => {
      if (!rect) {
        sel.style.display = 'none';
        return;
      }
      sel.style.display = 'block';
      sel.style.left = `${rect.x}px`;
      sel.style.top = `${rect.y}px`;
      sel.style.width = `${rect.width}px`;
      sel.style.height = `${rect.height}px`;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      finish(null);
    };
    const cleanup = () => {
      removeEventListener('keydown', onKey, true);
      removeEventListener('mousemove', onMove);
      removeEventListener('mouseup', onUp);
      delete (globalThis as unknown as { __nexoraRegion?: unknown }).__nexoraRegion;
      host.remove();
    };
    const finish = (value: Region | null) => {
      cleanup();
      resolve(value);
    };
    // A hook for the automated checks, which cannot drag with the mouse: they call full() to capture the whole tab.
    (globalThis as unknown as { __nexoraRegion?: unknown }).__nexoraRegion = {
      full: () => finish({ full: true }),
      cancel: () => finish(null),
      confirm: () => {
        if (rect && rect.width >= 4 && rect.height >= 4) finish({ ...rect, dpr: devicePixelRatio });
      },
    };
    // Releasing the mouse captures the rectangle at once, so no Enter is needed; a drag too small to be a rectangle is
    // cleared so the user can drag again.
    const onMove = (e: MouseEvent) => {
      if (!start) return;
      rect = {
        x: Math.min(start.x, e.clientX),
        y: Math.min(start.y, e.clientY),
        width: Math.abs(e.clientX - start.x),
        height: Math.abs(e.clientY - start.y),
      };
      draw();
    };
    const onUp = () => {
      if (!start) return;
      start = null;
      if (rect && rect.width >= 4 && rect.height >= 4) {
        finish({ ...rect, dpr: devicePixelRatio });
        return;
      }
      rect = null;
      draw();
    };
    mask.addEventListener('mousedown', (e: MouseEvent) => {
      start = { x: e.clientX, y: e.clientY };
      rect = { x: e.clientX, y: e.clientY, width: 0, height: 0 };
      draw();
    });
    addEventListener('mousemove', onMove);
    addEventListener('mouseup', onUp);
    (root.querySelector('[data-full]') as HTMLElement).addEventListener('click', () => finish({ full: true }));
    (root.querySelector('[data-cancel]') as HTMLElement).addEventListener('click', () => finish(null));
    addEventListener('keydown', onKey, true);
    document.documentElement.appendChild(host);
  });
}

/** Shows the region selector in a tab's top frame; resolves with the chosen region, or null when the user cancels. */
export async function injectRegion(tabId: number): Promise<Region | null> {
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId },
    func: selectRegion,
    injectImmediately: true,
  });
  return (injection?.result as Region | null) ?? null;
}

/** Crops a base64 PNG to a region given in CSS pixels; returns a base64 PNG. Runs in the worker. */
export async function cropToBase64(
  base64: string,
  region: { x: number; y: number; width: number; height: number; dpr: number },
): Promise<string> {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const sx = Math.max(0, Math.round(region.x * region.dpr));
  const sy = Math.max(0, Math.round(region.y * region.dpr));
  const sw = Math.min(bitmap.width - sx, Math.round(region.width * region.dpr));
  const sh = Math.min(bitmap.height - sy, Math.round(region.height * region.dpr));
  const canvas = new OffscreenCanvas(Math.max(1, sw), Math.max(1, sh));
  const context = canvas.getContext('2d');
  if (!context || sw < 1 || sh < 1) return base64;
  context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  bitmap.close();
  const out = await canvas.convertToBlob({ type: 'image/png' });
  const buffer = new Uint8Array(await out.arrayBuffer());
  let binary = '';
  for (const byte of buffer) binary += String.fromCharCode(byte);
  return btoa(binary);
}
