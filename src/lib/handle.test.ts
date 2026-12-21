import { describe, expect, it } from 'vitest';
import { isValidHandle, normalizeHandle } from './handle';

describe('normalizeHandle', () => {
  it('strips a leading @ and surrounding whitespace', () => {
    expect(normalizeHandle('  @alice.bsky.social ')).toBe('alice.bsky.social');
  });

  it('appends .bsky.social to a bare name', () => {
    expect(normalizeHandle('alice')).toBe('alice.bsky.social');
  });

  it('keeps custom domains as-is and lowercases them', () => {
    expect(normalizeHandle('Alice.Example.COM')).toBe('alice.example.com');
  });

  it('strips a pasted bsky.app profile url', () => {
    expect(normalizeHandle('https://bsky.app/profile/alice.bsky.social')).toBe('alice.bsky.social');
  });

  it('returns an empty string for empty input', () => {
    expect(normalizeHandle('   ')).toBe('');
  });
});

describe('isValidHandle', () => {
  it.each(['alice.bsky.social', 'a.co', 'xn--ls8h.test', 'my-name.example.com'])('accepts %s', (h) => {
    expect(isValidHandle(h)).toBe(true);
  });

  it.each(['', 'alice', 'bad..handle', '-alice.bsky.social', 'alice.bsky.123', 'al ice.bsky.social', `${'a'.repeat(254)}.com`])(
    'rejects %s',
    (h) => {
      expect(isValidHandle(h)).toBe(false);
    },
  );
});
