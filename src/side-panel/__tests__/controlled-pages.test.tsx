// The pages frame: folded away by default when the panel opens (even for a single page), one row each when opened, a
// globe when a page has no favicon, one control that leaves a page to the user or takes it back (two coloured states,
// each with a tooltip), and a mark on the page acted on.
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

const LEAVE = 'Leave this page to me';
const TAKE_BACK = 'Let the agent use this page again';

describe('ControlledPages', () => {
  it('is folded away by default, for a single page too', () => {
    const one = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} />);
    expect(one).toContain('aria-expanded="false"');
    expect(one).not.toContain('example.com');
    const many = renderToStaticMarkup(
      <ControlledPages tabs={[tab({ tabId: 1 }), tab({ tabId: 2, url: 'https://two.example/b' })]} />,
    );
    expect(many).toContain('aria-expanded="false"');
    expect(many).not.toContain('example.com');
  });

  it('shows one row per page when opened', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} defaultOpen />);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('Example');
    expect(html).toContain('example.com');
  });

  it('shows a globe when a page has no usable favicon', () => {
    expect(renderToStaticMarkup(<ControlledPages tabs={[tab({})]} defaultOpen />)).toContain('<svg');
  });

  it('renders nothing when there are no pages', () => {
    expect(renderToStaticMarkup(<ControlledPages tabs={[]} />)).toBe('');
  });

  it('offers to leave a controlled page to the user, with a tooltip', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} defaultOpen onExclude={() => {}} />);
    expect(html).toContain(LEAVE);
    expect(html).not.toContain(TAKE_BACK);
  });

  it('offers to take an opted-out page back, with a tooltip', () => {
    const html = renderToStaticMarkup(
      <ControlledPages tabs={[tab({ excluded: true, excludedReason: 'user' })]} defaultOpen onInclude={() => {}} />,
    );
    expect(html).toContain(TAKE_BACK);
    expect(html).not.toContain(LEAVE);
  });

  it('marks a blocked page and offers no control', () => {
    const html = renderToStaticMarkup(
      <ControlledPages tabs={[tab({ excluded: true, excludedReason: 'blocked' })]} defaultOpen onInclude={() => {}} />,
    );
    expect(html).toContain('Blocked site');
    expect(html).not.toContain(TAKE_BACK);
    expect(html).not.toContain(LEAVE);
  });

  it('marks the page the agent is acting on', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} defaultOpen actingTabId={1} />);
    expect(html).toContain('Working');
  });

  it('shows the auto-switch switch on by default', () => {
    const html = renderToStaticMarkup(<ControlledPages tabs={[tab({})]} defaultOpen onAutoSwitch={() => {}} />);
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
  });

  it('shows the auto-switch switch off when the setting is off', () => {
    const html = renderToStaticMarkup(
      <ControlledPages tabs={[tab({})]} defaultOpen autoSwitch={false} onAutoSwitch={() => {}} />,
    );
    expect(html).toContain('aria-checked="false"');
  });
});
