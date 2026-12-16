// The pages frame: folded away by default with more than one page, one row each when open, a globe when a page has no
// favicon.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ScopeTab } from '@src/ui/protocol';
import { ControlledPages } from '../ControlledPages';

const tab = (over: Partial<ScopeTab>): ScopeTab => ({
  tabId: 1,
  title: 'Example',
  url: 'https://example.com/a',
  origin: 'agent',
  ...over,
});

describe('ControlledPages', () => {
  it('folds away by default when there is more than one page', () => {
    const html = renderToStaticMarkup(
      <ControlledPages
        tabs={[tab({ tabId: 1 }), tab({ tabId: 2, url: 'https://two.example/b' })]}
        onUnshare={() => {}}
      />,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('example.com');
  });

  it('shows one row per page when there is a single page', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} onUnshare={() => {}} />);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('Example');
    expect(html).toContain('example.com');
  });

  it('shows a globe when a page has no usable favicon', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({ favIconUrl: undefined })]} onUnshare={() => {}} />);
    expect(html).toContain('<svg');
  });

  it('renders nothing when no page is controlled', () => {
    expect(renderToStaticMarkup(<ControlledPages tabs={[]} onUnshare={() => {}} />)).toBe('');
  });

  it('offers the remove button even for the start tab, so a lone tab can leave its group', () => {
    const html = renderToStaticMarkup(
      <ControlledPages tabs={[tab({ origin: 'start', favIconUrl: undefined })]} onUnshare={() => {}} />,
    );
    // The CloseIcon path is only the remove button's.
    expect(html).toContain('M6 6l12 12M18 6L6 18');
  });

  it('shows no remove button for a page that is not in a group yet', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({ origin: 'start' })]} />);
    expect(html).not.toContain('M6 6l12 12M18 6L6 18');
  });
});
