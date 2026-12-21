import { describe, expect, it } from 'vitest';
import { messageFor } from './error-messages';
import type { FeedErrorKind } from './types';

const kinds: FeedErrorKind[] = ['invalid-handle', 'not-found', 'rate-limited', 'unavailable', 'timeout', 'network', 'invalid-response'];

describe('messageFor', () => {
  it.each(kinds)('returns a non-empty, sentence-cased message for %s', (kind) => {
    const msg = messageFor(kind);
    expect(msg.length).toBeGreaterThan(10);
    expect(msg[0]).toBe(msg[0]?.toUpperCase());
  });

  it('tells viewers a missing account is the broadcaster setup, not their fault', () => {
    expect(messageFor('not-found')).toMatch(/account/i);
  });
});
