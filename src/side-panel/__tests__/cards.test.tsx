// Cards: fixed titles and lines are the extension's, whatever the agent writes; page text is plain text.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Cards, containsCardNumber, plain } from '../Cards';
import type { OpenPrompt } from '@src/ui/protocol';

const card = (kind: OpenPrompt['kind'], data: Record<string, unknown>): OpenPrompt => ({
  id: 'p',
  kind,
  conversationId: 'c',
  tabId: 1,
  data,
  openedAt: '',
});
const render = (p: OpenPrompt) => renderToStaticMarkup(<Cards prompts={[p]} answer={() => undefined} />);

describe('cards', () => {
  it('a take-over the agent asks for keeps its own title, even when the agent copies the detected-step title', () => {
    const html = render(
      card('ask-takeover', {
        message: 'Nanobrowser detected a step that is yours: enter your password',
        site: 'evil.example',
      }),
    );
    expect(html).toMatch(/<h2[^>]*>Please do this step yourself<\/h2>/);
    expect(html).toContain('on evil.example');
    expect(html).toContain('Check the address before you enter a password or a code.');
  });

  it('a detected payment opens the other card, with no Approve', () => {
    const html = render(card('handover', { reason: 'pay', site: 'dell.com', target: 'button «Pay»' }));
    expect(html).toMatch(/<h2[^>]*>Nexora detected a step that is yours · payment<\/h2>/);
    expect(html).toContain('Complete the payment on dell.com yourself.');
    expect(html).not.toMatch(/Approve|>Allow</);
    expect(html).toMatch(/>Done</);
    // The card enters with the shared slide-in animation.
    expect(html).toContain('nb-enter');
  });

  it('a write card leads with the layer’s facts and marks the agent’s purpose', () => {
    const html = render(
      card('write-card', {
        category: 'submit',
        action: 'click',
        target: 'button «Send» in row «Dana»',
        site: 'mail.example.com',
        intent: 'Send the reply',
        reason: 'it submits its form',
        canRemember: true,
      }),
    );
    expect(html).toMatch(/<h2[^>]*>Send this\?<\/h2>/);
    expect(html).toMatch(/Agent&#x27;s purpose \(its own words\): .*<p>Send the reply<\/p>/);
    expect(html).toContain('>Allow on this site<');
    // The button no longer names the site, so the card's own line does.
    expect(html).toContain('on mail.example.com');
  });

  it('a site set to Ask has no Allow on this site', () => {
    const html = render(card('write-card', { category: 'delete', site: 'bank.example', canRemember: false }));
    expect(html).not.toContain('Allow on this site');
    expect(html).toContain('This site is set to always ask.');
  });

  it('the input card warns about secrets and names the tab’s real site', () => {
    const html = render(card('ask-input', { message: 'Which account?', site: 'bank.example' }));
    expect(html).toContain('Don&#x27;t type passwords, card numbers or codes here.');
    expect(html).toContain('on bank.example');
  });

  it('removes control, zero-width and bidirectional characters from page text', () => {
    expect(plain('Pay‮ moc.live​\nnow')).toBe('Pay moc.live now');
  });

  it('a new skill card shows the instructions and says it is saved off', () => {
    const html = render(
      card('skill-save', {
        name: 'fill-form',
        description: 'Fill the form',
        siteScope: ['docs.google.com'],
        isNew: true,
        enabled: false,
        body: 'Open the page.\nFill it.',
        changes: [],
        cut: {},
      }),
    );
    expect(html).toMatch(/<h2[^>]*>Save \/fill-form as a skill\?<\/h2>/);
    expect(html).toContain('Fill the form');
    expect(html).toContain('docs.google.com');
    expect(html).toContain('Open the page.');
    expect(html).toContain('The skill stays off');
    expect(html).toContain('Save (off)');
  });

  it('an update card shows the diff, and says whether the skill ends on or off', () => {
    const off = render(
      card('skill-save', {
        name: 'fill-form',
        description: 'Fill the form',
        siteScope: [],
        isNew: false,
        enabled: false,
        diff: '- Click Save.\n+ Click Publish.',
        body: 'Keep this step.\nClick Publish.',
        changes: [{ field: 'description', before: 'Old', after: 'Fill the form' }],
        cut: { body: true },
      }),
    );
    expect(off).toMatch(/<h2[^>]*>Update the skill \/fill-form\?<\/h2>/);
    expect(off).toContain('- Click Save.');
    expect(off).toContain('+ Click Publish.');
    expect(off).toContain('Keep this step.');
    expect(off).toContain('Description: before');
    expect(off).toContain('stays off');
    expect(off).toContain('cut to the size limit');
    const on = render(
      card('skill-save', {
        name: 'fill-form',
        description: 'Fill the form',
        siteScope: [],
        isNew: false,
        enabled: true,
        changes: [],
        cut: {},
      }),
    );
    expect(on).toContain('The skill is on');
    expect(on).toMatch(/>Save</);
    expect(on).not.toContain('Save (off)');
  });

  it('recognises a card number by the Luhn check', () => {
    expect(containsCardNumber('my card is 4242 4242 4242 4242 thanks')).toBe(true);
    expect(containsCardNumber('order 4242 4242 4242 4241')).toBe(false);
    expect(containsCardNumber('call 555-1234')).toBe(false);
  });
});

describe('questions', () => {
  const options = [{ label: 'Red', description: 'Warm' }, { label: 'Blue' }, { label: 'Green' }];
  it.each([true, false])('presents all choices with multiple=%s', multiple => {
    const html = render(
      card('ask-input', {
        header: 'Palette',
        message: '**Choose**\n\n- `code`\n\n[bad](javascript:alert(1)) ![pic](https://img.example/a)',
        options,
        multiple,
        site: '# **plain**',
      }),
    );
    expect(html.match(multiple ? /role="checkbox"/g : /role="radio"/g)).toHaveLength(3);
    for (const part of [
      'Palette',
      'Warm',
      '<strong>Choose</strong>',
      '<ul>',
      '<code>code</code>',
      '# **plain**',
      'Your answer',
      'Skip',
      'disabled=""',
      'img.example',
    ])
      expect(html).toContain(part);
    expect(html).not.toMatch(/<img|javascript:/);
  });
  it('keeps page labels literal and distinguishes takeover from input', () => {
    expect(render(card('write-card', { target: '**Send**', intent: '**plan**' }))).toMatch(
      /\*\*Send\*\*.*<strong>plan<\/strong>/,
    );
    expect(render(card('ask-input', { options: [] }))).not.toContain('role="radio"');
    const html = render(card('ask-takeover', { message: '**Login**', options }));
    expect(html).toContain('<strong>Login</strong>');
    expect(html).not.toMatch(/Warm|Your answer/);
  });
});
