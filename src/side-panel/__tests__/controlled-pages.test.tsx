// The pages frame: folded away by default with more than one page, one row each when open, a globe when a page has no
// favicon, a take-back button for a page the user left out, and a mark on the page being acted on.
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

const CHECK = 'M5 12l5 5 9-10';

describe('ControlledPages', () => {
  it('folds away by default when there is more than one page', () => {
    const html = renderToStaticMarkup(
      <ControlledPages tabs={[tab({ tabId: 1 }), tab({ tabId: 2, url: 'https://two.example/b' })]} />,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('example.com');
  });

  it('shows one row per page when there is a single page', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} />);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('Example');
    expect(html).toContain('example.com');
  });

  it('shows a globe when a page has no usable favicon', () => {
    expect(renderToStaticMarkup(<ControlledPages tabs={[tab({})]} />)).toContain('<svg');
  });

  it('renders nothing when there are no pages', () => {
    expect(renderToStaticMarkup(<ControlledPages tabs={[]} />)).toBe('');
  });

  it('offers to take an opted-out page back', () => {
    const html = renderToStaticMarkup(
      <ControlledPages tabs={[tab({ excluded: true, excludedReason: 'user' })]} onInclude={() => {}} />,
    );
    expect(html).toContain('Let the agent use');
    // The CheckIcon path is only the take-back button's here.
    expect(html).toContain(CHECK);
  });

  it('marks a blocked page and offers no take-back', () => {
    const html = renderToStaticMarkup(
      <ControlledPages tabs={[tab({ excluded: true, excludedReason: 'blocked' })]} onInclude={() => {}} />,
    );
    expect(html).toContain('Blocked site');
    expect(html).not.toContain(CHECK);
  });

  it('marks the page the agent is acting on', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} actingTabId={1} />);
    expect(html).toContain('Working');
  });
});
