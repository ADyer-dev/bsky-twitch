import { describe, expect, it, vi } from 'vitest';
import { FeedError, fetchAuthorFeed } from './bsky-client';

/**
 * builds a fetch stub that resolves with one json response
 *
 * @param {number} status - http status code to return
 * @param {unknown} body - value serialized as the json body
 * @returns {typeof fetch} a fetch-compatible mock
 */
function fetchReturning(status: number, body: unknown): typeof fetch {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
}

const okBody = {
  feed: [
    {
      post: {
        uri: 'at://did:plc:a/app.bsky.feed.post/1',
        author: { did: 'did:plc:a', handle: 'alice.bsky.social' },
        record: { text: 'hi', createdAt: '2026-12-14T10:00:00Z' },
      },
    },
  ],
};

/**
 * runs fetchAuthorFeed and returns the FeedError it throws
 *
 * @param {Promise<unknown>} promise - the pending fetchAuthorFeed call
 * @returns {Promise<FeedError>} the thrown error
 * @throws {Error} when the call resolves or throws something other than FeedError
 */
async function caught(promise: Promise<unknown>): Promise<FeedError> {
  try {
    await promise;
  } catch (e) {
    if (e instanceof FeedError) return e;
    throw new Error(`expected FeedError, got ${String(e)}`);
  }
  throw new Error('expected rejection');
}

describe('fetchAuthorFeed', () => {
  it('calls the public appview with the handle, limit and no-replies filter', async () => {
    const fetchFn = fetchReturning(200, okBody);
    const posts = await fetchAuthorFeed('alice.bsky.social', { fetchFn, limit: 7 });
    expect(posts).toHaveLength(1);
    const url = new URL(String(vi.mocked(fetchFn).mock.calls[0]?.[0]));
    expect(url.origin + url.pathname).toBe('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed');
    expect(Object.fromEntries(url.searchParams)).toEqual({ actor: 'alice.bsky.social', limit: '7', filter: 'posts_no_replies' });
  });

  it('rejects an invalid handle without calling the network', async () => {
    const fetchFn = fetchReturning(200, okBody);
    const err = await caught(fetchAuthorFeed('bad..handle', { fetchFn }));
    expect(err.kind).toBe('invalid-handle');
    expect(err.retryable).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('maps "Profile not found" to not-found', async () => {
    const err = await caught(
      fetchAuthorFeed('ghost.bsky.social', { fetchFn: fetchReturning(400, { error: 'InvalidRequest', message: 'Profile not found' }) }),
    );
    expect(err.kind).toBe('not-found');
    expect(err.retryable).toBe(false);
  });

  it.each([
    [429, 'rate-limited', true],
    [502, 'unavailable', true],
    [400, 'invalid-handle', false],
  ] as const)('maps http %d to %s', async (status, kind, retryable) => {
    const err = await caught(fetchAuthorFeed('alice.bsky.social', { fetchFn: fetchReturning(status, { error: 'x' }) }));
    expect(err.kind).toBe(kind);
    expect(err.retryable).toBe(retryable);
  });

  it('maps a network failure to network', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const err = await caught(fetchAuthorFeed('alice.bsky.social', { fetchFn }));
    expect(err.kind).toBe('network');
    expect(err.retryable).toBe(true);
  });

  it('maps an aborted request to timeout', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new DOMException('timed out', 'TimeoutError'));
    const err = await caught(fetchAuthorFeed('alice.bsky.social', { fetchFn }));
    expect(err.kind).toBe('timeout');
  });

  it('maps a malformed body to invalid-response', async () => {
    const err = await caught(fetchAuthorFeed('alice.bsky.social', { fetchFn: fetchReturning(200, { nope: 1 }) }));
    expect(err.kind).toBe('invalid-response');
    expect(err.retryable).toBe(false);
  });
});
