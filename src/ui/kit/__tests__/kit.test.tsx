// The kit's components keep their variants, tokens and labels.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, Card, ComboBox, Dropdown, EmptyState, Notice, Switch } from '../index';

describe('kit', () => {
  it('Button variants carry their tokens', () => {
    expect(renderToStaticMarkup(<Button variant="primary">Go</Button>)).toContain('bg-nb-accent');
    expect(renderToStaticMarkup(<Button variant="danger">Delete</Button>)).toContain('text-red-700');
    expect(renderToStaticMarkup(<Button>Plain</Button>)).toContain('border-nb-border');
  });

  it('EmptyState shows its title and description', () => {
    const html = renderToStaticMarkup(<EmptyState title="Nothing here" description="Add one above." />);
    expect(html).toContain('Nothing here');
    expect(html).toContain('Add one above.');
  });

  it('Notice leads with a tone mark and carries the text', () => {
    const html = renderToStaticMarkup(<Notice tone="warn">Careful</Notice>);
    expect(html).toContain('Careful');
    expect(html).toContain('<svg');
    expect(html).toContain('amber');
  });

  it('Card and Switch render their content and state', () => {
    expect(renderToStaticMarkup(<Card>body</Card>)).toContain('body');
    const sw = renderToStaticMarkup(<Switch checked aria-label="on" onChange={() => {}} />);
    expect(sw).toContain('aria-checked="true"');
  });

  // The open/closed, keyboard and pick behaviour runs in a real browser (the model-picker check); here the closed
  // markup carries the attributes the checks and assistive technology read.
  it('Dropdown renders a menu button named by its label and value', () => {
    const html = renderToStaticMarkup(
      <Dropdown
        label="Model"
        value="alpha"
        options={[
          { value: 'alpha', label: 'Alpha' },
          { value: 'beta', label: 'Beta' },
        ]}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain('aria-label="Model"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('data-label="Model"');
    expect(html).toContain('data-value="alpha"');
    expect(html).toContain('Alpha');
  });

  it('ComboBox renders an input with the combobox role and the typed value', () => {
    const html = renderToStaticMarkup(
      <ComboBox label="Add a model" value="gpt" options={['gpt-4o']} onChange={() => {}} placeholder="Model name" />,
    );
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-label="Add a model"');
    expect(html).toContain('value="gpt"');
    expect(html).toContain('placeholder="Model name"');
  });
});
