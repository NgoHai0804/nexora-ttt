import { describe, expect, it, vi } from 'vitest';
import type { CdpPort } from '../../core/ports';
import type { Page } from '../puppeteer';
import { PuppeteerPagePort, pngSize } from '../page-port';

// A 1×1 PNG, enough for pngSize to read its IHDR header.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('screenshots with a scale', () => {
  it('forwards the scale into a clipped capture', async () => {
    const send = vi.fn(async (_sessionId: unknown, method: string) => {
      if (method === 'Page.captureScreenshot') return { data: PNG };
      return {};
    });
    const port = new PuppeteerPagePort({} as Page, { send } as unknown as CdpPort);
    const shot = await port.screenshot({ clip: { x: 10, y: 20, width: 30, height: 40 }, scale: 3 });
    expect(send).toHaveBeenCalledWith(
      undefined,
      'Page.captureScreenshot',
      expect.objectContaining({
        clip: { x: 10, y: 20, width: 30, height: 40, scale: 3 },
        captureBeyondViewport: true,
      }),
      20_000,
    );
    expect([shot.width, shot.height]).toEqual([pngSize(PNG).width, pngSize(PNG).height]);
  });

  it('uses the scale for a full-page capture too', async () => {
    const send = vi.fn(async (_sessionId: unknown, method: string) => {
      if (method === 'Page.getLayoutMetrics') return { cssContentSize: { width: 800, height: 600 } };
      if (method === 'Page.captureScreenshot') return { data: PNG };
      return {};
    });
    const port = new PuppeteerPagePort({} as Page, { send } as unknown as CdpPort);
    await port.screenshot({ fullPage: true, scale: 2 });
    expect(send).toHaveBeenCalledWith(
      undefined,
      'Page.captureScreenshot',
      expect.objectContaining({ clip: { x: 0, y: 0, width: 800, height: 600, scale: 2 } }),
      20_000,
    );
  });
});
