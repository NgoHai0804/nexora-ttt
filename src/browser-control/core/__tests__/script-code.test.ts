import { describe, expect, it } from 'vitest';
import { hasInvisibleCode } from '../tools/script-code';

describe('a script shown on the confirmation card', () => {
  it('accepts ordinary code and JavaScript whitespace', () => {
    expect(hasInvisibleCode("const note = 'hello';\n\treturn note;")).toBe(false);
  });

  it('rejects characters the card would rewrite', () => {
    expect(hasInvisibleCode('const a\u200Bb = 1;')).toBe(true);
    expect(hasInvisibleCode('const a = 1;\u202E')).toBe(true);
    expect(hasInvisibleCode('\uFEFFconst a = 1;')).toBe(true);
  });
});
