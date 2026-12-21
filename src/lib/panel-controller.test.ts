import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedError } from './bsky-client';
import { createPanelController } from './panel-controller';
import type { FeedPost } from './types';

/**
 * builds a minimal post for controller tests
 *
 * @param {string | null} repostedBy - reposting handle, or null for an original post
 * @returns {FeedPost} a post view model
 */
function post(repostedBy: string | null = null): FeedPost {
  return {
    uri: `at://${String(repostedBy)}`,
    url: 'https://bsky.app/profile/x/post/1',
    text: 'hi',
    createdAt: '2026-12-14T11:00:00Z',
    author: { handle: 'alice.bsky.social', displayName: 'Alice', avatar: null },
    repostedBy,
    images: [],
    linkCard: null,
    counts: { likes: 0, reposts: 0, replies: 0 },
  };
}

let feedEl: HTMLElement;
let statusEl: HTMLElement;

beforeEach(() => {
  feedEl = document.createElement('div');
  statusEl = document.createElement('div');
});

const noSleep = (): Promise<void> => Promise.resolve();

describe('createPanelController', () => {
  it('shows a setup prompt when there is no config', async () => {
    const fetchFeed = vi.fn();
    const panel = createPanelController({ feedEl, statusEl, fetchFeed, sleep: noSleep });
    await panel.show(null);
    expect(fetchFeed).not.toHaveBeenCalled();
    expect(statusEl.textContent).toMatch(/not set up/i);
    expect(statusEl.hidden).toBe(false);
  });

  it('fetches and renders the configured feed, then hides the status', async () => {
    const fetchFeed = vi.fn().mockResolvedValue([post(), post()]);
    const panel = createPanelController({ feedEl, statusEl, fetchFeed, sleep: noSleep });
    await panel.show({ blueskyHandle: 'alice.bsky.social', showReposts: true });
    expect(fetchFeed).toHaveBeenCalledWith('alice.bsky.social');
    expect(feedEl.querySelectorAll('article.post')).toHaveLength(2);
    expect(statusEl.hidden).toBe(true);
  });

  it('filters reposts when the broadcaster turned them off', async () => {
    const fetchFeed = vi.fn().mockResolvedValue([post(), post('carol.bsky.social')]);
    const panel = createPanelController({ feedEl, statusEl, fetchFeed, sleep: noSleep });
    await panel.show({ blueskyHandle: 'alice.bsky.social', showReposts: false });
    expect(feedEl.querySelectorAll('article.post')).toHaveLength(1);
  });

  it('retries transient errors before succeeding', async () => {
    const fetchFeed = vi.fn().mockRejectedValueOnce(new FeedError('network', 'x')).mockResolvedValue([post()]);
    const panel = createPanelController({ feedEl, statusEl, fetchFeed, sleep: noSleep });
    await panel.show({ blueskyHandle: 'alice.bsky.social', showReposts: true });
    expect(fetchFeed).toHaveBeenCalledTimes(2);
    expect(feedEl.querySelectorAll('article.post')).toHaveLength(1);
  });

  it('shows the mapped message for a permanent error without retrying', async () => {
    const fetchFeed = vi.fn().mockRejectedValue(new FeedError('not-found', 'x'));
    const panel = createPanelController({ feedEl, statusEl, fetchFeed, sleep: noSleep });
    await panel.show({ blueskyHandle: 'ghost.bsky.social', showReposts: true });
    expect(fetchFeed).toHaveBeenCalledTimes(1);
    expect(statusEl.textContent).toMatch(/account/i);
    expect(statusEl.classList.contains('error')).toBe(true);
  });

  it('keeps the last good posts on screen when a refresh fails', async () => {
    const fetchFeed = vi.fn().mockResolvedValueOnce([post()]).mockRejectedValue(new FeedError('unavailable', 'x'));
    const panel = createPanelController({ feedEl, statusEl, fetchFeed, sleep: noSleep });
    const config = { blueskyHandle: 'alice.bsky.social', showReposts: true };
    await panel.show(config);
    await panel.refresh();
    expect(feedEl.querySelectorAll('article.post')).toHaveLength(1);
  });

  it('ignores a stale response that resolves after a newer config', async () => {
    let resolveOld: (posts: FeedPost[]) => void = () => undefined;
    const fetchFeed = vi
      .fn()
      .mockImplementationOnce(() => new Promise<FeedPost[]>((r) => (resolveOld = r)))
      .mockResolvedValueOnce([post()]);
    const panel = createPanelController({ feedEl, statusEl, fetchFeed, sleep: noSleep });
    const first = panel.show({ blueskyHandle: 'old.bsky.social', showReposts: true });
    await panel.show({ blueskyHandle: 'new.bsky.social', showReposts: true });
    resolveOld([post(), post(), post()]);
    await first;
    expect(feedEl.querySelectorAll('article.post')).toHaveLength(1);
  });
});
