// The panel's reducer: the worker's events build the state, and the screenshot's error is cleared by the panel's own
// action and by a capture that arrives, so a stale message never sticks.
import { describe, expect, it } from 'vitest';
import type { AttachmentRef } from '@src/ui/protocol';
import { INITIAL, reduce } from '../state';

const ref: AttachmentRef = { id: 'a', name: 'screenshot.png', mimeType: 'image/png', size: 10 };

describe('the panel reducer', () => {
  it('shows an error the worker sends', () => {
    const state = reduce(INITIAL, { type: 'error', message: 'boom', seq: 1, conversationId: null });
    expect(state.error).toBe('boom');
  });

  it('clears the error when a new capture starts', () => {
    const withError = reduce(INITIAL, {
      type: 'error',
      message: 'This page does not allow selecting a region to capture.',
      seq: 1,
      conversationId: null,
    });
    expect(reduce(withError, { type: 'clear-error' }).error).toBe(null);
  });

  it('clears the error when a capture arrives, and keeps the file', () => {
    const withError = reduce(INITIAL, { type: 'error', message: 'old', seq: 1, conversationId: null });
    const next = reduce(withError, { type: 'attached', ref, seq: 2, conversationId: null });
    expect(next.error).toBe(null);
    expect(next.attached).toEqual([{ ref, preview: undefined }]);
  });
});
