// Motion: the shared enter/pop/shot animations live in the stylesheet, and the reduced-motion guard disables them.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(fileURLToPath(new URL('../index.css', import.meta.url)), 'utf8');

describe('motion', () => {
  it('defines the enter, pop and shot animations', () => {
    expect(css).toContain('@keyframes nb-enter');
    expect(css).toContain('@keyframes nb-pop');
    expect(css).toContain('@keyframes nb-shot');
    expect(css).toContain('.nb-shot');
  });

  it('disables animation under prefers-reduced-motion', () => {
    expect(css).toMatch(/prefers-reduced-motion[^{]*\{[\s\S]*animation-duration:\s*0\.01ms/);
  });
});
