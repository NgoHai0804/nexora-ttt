// The kit's components keep their variants, tokens and labels.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, Card, EmptyState, Notice, Switch } from '../index';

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
});
