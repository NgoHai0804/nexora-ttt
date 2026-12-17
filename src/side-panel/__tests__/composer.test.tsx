import { it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Composer } from '../Composer';

it.each(['ask', 'auto'] as const)('shows auto approval in %s mode with and without a microphone', mode => {
  for (const transcribe of [undefined, null, async () => 'voice']) {
    const html = renderToStaticMarkup(
      <Composer
        mode={mode}
        active={mode === 'auto'}
        models={[]}
        model={null}
        history={[]}
        onSend={vi.fn()}
        onStop={vi.fn()}
        onMode={vi.fn()}
        onModel={vi.fn()}
        transcribe={transcribe}
      />,
    );
    expect(html).not.toContain('data-label="Mode"');
    expect(html).toContain('data-role="auto-approve"');
    expect(html.includes('aria-label="Voice input"')).toBe(transcribe !== undefined);
    if (transcribe !== undefined)
      expect(html.indexOf('data-role="auto-approve"')).toBeLessThan(html.indexOf('aria-label="Voice input"'));
    expect(html).toContain('Auto approve ' + (mode === 'auto' ? 'on' : 'off'));
    expect(html).toContain('aria-pressed="' + (mode === 'auto') + '"');
  }
});
