import { describe, expect, it } from 'vitest';
import { ScriptArgsSchema } from '../../protocol/schemas';

describe('the script tool arguments', () => {
  it('accepts the observe key the agent loop adds to every mutation', () => {
    const parsed = ScriptArgsSchema.safeParse({ code: '1 + 1', observe: 'diff' });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.observe).toBe('diff');
  });

  it('still rejects an unknown key', () => {
    expect(ScriptArgsSchema.safeParse({ code: '1 + 1', unexpected: true }).success).toBe(false);
  });
});
